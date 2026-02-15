'''
Image processing pipeline utilities.

This module currently exposes:

- remove_background: uses a pretrained ML model (rembg) to remove the background
  from an image and return an RGBA image with transparency.
- white_background: (stub) will composite the result onto a white background.
- lighting: will adjust lighting so it appears brighter.
- stylize_with_gemini: uses gemini image generation 1.5 (nano banana pro)
'''

from io import BytesIO

import base64
import io
import os
from typing import Any

import requests

import numpy as np
import google.generativeai as genai
from PIL import Image, ImageEnhance, ImageOps
from rembg import remove as rembg_remove

# New Gemini SDK (google-genai). Keep separate from google.generativeai.
from google import genai as google_genai
from google.genai import types


def remove_background(image: Image.Image) -> Image.Image:
    """Remove the background from an image using the rembg ML model.

    Args:
        image: A Pillow Image instance.

    Returns:
        A Pillow Image in RGBA mode with background made transparent.
    """

    if not isinstance(image, Image.Image):
        raise TypeError("remove_background expected a PIL.Image.Image instance")

    # Ensure we are working with an RGBA-capable format
    if image.mode not in ("RGB", "RGBA"):
        image = image.convert("RGBA")

    # Convert Pillow image to bytes (PNG to preserve quality and support alpha)
    buf = BytesIO()
    image.save(buf, format="PNG")
    input_bytes = buf.getvalue()

    # rembg returns PNG bytes with background removed
    output_bytes = rembg_remove(input_bytes)

    out_buf = BytesIO(output_bytes)
    result = Image.open(out_buf).convert("RGBA")
    return result


def white_background(image: Image.Image) -> Image.Image:
    """Composite an RGBA image onto a solid white background.

    Expects a Pillow Image. Callers should pass the output of
    ``remove_background`` or ensure the image has an alpha channel.
    """

    if not isinstance(image, Image.Image):
        raise TypeError("white_background expected a PIL.Image.Image instance")

    # composite the transparent result from remove_background onto white
    white_bg = Image.new("RGBA", image.size, (255, 255, 255, 255))
    white_bg.paste(image, (0, 0), image)
    return white_bg


def replace_background_white(image: Image.Image) -> Image.Image:
    """Remove background with rembg and composite onto white.

    Returns a solid RGB image (no transparency).
    """

    if not isinstance(image, Image.Image):
        raise TypeError("replace_background_white expected a PIL.Image.Image instance")
    transparent_result = remove_background(image)

    white_bg = Image.new("RGBA", transparent_result.size, (255, 255, 255, 255))
    
    # Alpha composite handles the partial transparency
    comp = Image.alpha_composite(white_bg, transparent_result)

    # Convert to RGB to discard alpha channel completely
    return comp.convert("RGB")


def lighting(image: Image.Image, gamma: float = 1.6) -> Image.Image:
    """Apply gamma-based lighting adjustments to an image.

    Brightens primarily shadows and midtones while preserving highlights.

    Args:
        image: Pillow Image to adjust.
        gamma: Gamma factor; must be > 0. Values > 1 brighten shadows.
    """
    if not isinstance(image, Image.Image):
        raise TypeError("lighting expected a PIL.Image.Image instance")

    if not isinstance(gamma, (int, float)) or gamma <= 0:
        raise ValueError("lighting 'gamma' must be a positive number")
    if image.mode != "RGB":
        image = image.convert("RGB")

    arr = np.asarray(image).astype(np.float32) / 255.0

    # 1. Gamma brighten (moderate)
    inv_gamma = 1.0 / gamma  # gamma > 1 => brighten
    arr_gamma = np.power(arr, inv_gamma)

    # 2. Approximate luminance (0=dark, 1=bright)
    # These are RGB luminance arrays with values suggested by sites online
    lum = 0.2126 * arr[..., 0] + 0.7152 * arr[..., 1] + 0.0722 * arr[..., 2]

    # 3. Weight: more effect on shadows, quickly taper for brights
    base_weight = 1.0 - np.clip(lum, 0.0, 1.0)

    shadow_bias = 1.4  # More effect on shadows; suggested by online sources
    weight = np.power(base_weight, shadow_bias)
    weight_3c = weight[..., None]

    # 4. Blend gamma result into original
    out = arr * (1.0 - weight_3c) + arr_gamma * weight_3c

    # 5. Gently clamp extreme highlights back toward original
    out_lum = 0.2126 * out[..., 0] + 0.7152 * out[..., 1] + 0.0722 * out[..., 2] # same RGB weights as before
    highlight_mask = np.clip((out_lum - 0.85) / 0.15, 0.0, 1.0)[..., None] # Ratio ideal according to online sources
    preserve_factor = 0.5  # slightly less aggressive than before
    out = out * (1.0 - highlight_mask * preserve_factor) + arr * (highlight_mask * preserve_factor)

    # 6. Convert back to image and add a tiny contrast/saturation boost
    out_img = Image.fromarray((np.clip(out, 0.0, 1.0) * 255).astype(np.uint8), mode="RGB")

    # Small global adjustments: restore punch without re-crushing shadows
    out_img = ImageEnhance.Contrast(out_img).enhance(1.05) 
    out_img = ImageEnhance.Color(out_img).enhance(1.05)      

    return out_img


def to_square_1024(
    image: Image.Image,
    background: tuple[int, int, int] = (255, 255, 255),
    mode: str = "pad",
) -> Image.Image:
    """Convert an image to exactly 1024x1024.

    Why:
      Many image-edit APIs expect square inputs for best results.

    Modes:
      - "pad" (default): preserves aspect ratio and pads with `background`.
      - "crop": center-crops to square then resizes.
      - "stretch": resizes directly to 1024x1024 (can distort).

    Returns:
      A new RGB Pillow image of size (1024, 1024).
    """

    if not isinstance(image, Image.Image):
        raise TypeError("to_square_1024 expected a PIL.Image.Image instance")

    img = image.convert("RGB")
    target = 1024

    used_mode = (mode or "pad").strip().lower()
    if used_mode not in ("pad", "crop", "stretch"):
        raise ValueError("mode must be one of: 'pad', 'crop', 'stretch'")

    # Pillow >= 10: Image.Resampling exists.
    resample = getattr(Image, "Resampling", Image).LANCZOS

    if used_mode == "stretch":
        return img.resize((target, target), resample=resample)

    if used_mode == "crop":
        # Center-crop to square then resize.
        w, h = img.size
        side = min(w, h)
        left = (w - side) // 2
        top = (h - side) // 2
        cropped = img.crop((left, top, left + side, top + side))
        return cropped.resize((target, target), resample=resample)

    # pad: scale longest side to target, preserve aspect ratio, pad the rest.
    w, h = img.size
    if w == 0 or h == 0:
        raise ValueError("Image has invalid dimensions")

    scale = min(target / w, target / h)
    new_w = max(1, int(round(w * scale)))
    new_h = max(1, int(round(h * scale)))
    resized = img.resize((new_w, new_h), resample=resample)

    canvas = Image.new("RGB", (target, target), background)
    offset = ((target - new_w) // 2, (target - new_h) // 2)
    canvas.paste(resized, offset)
    return canvas


def to_square_768(
    image: Image.Image,
    background: tuple[int, int, int] = (255, 255, 255),
    mode: str = "pad",
) -> Image.Image:
    """Convert an image to exactly 768x768.

    This is primarily used for Gemini calls to reduce token usage.
    Uses the same behavior as ``to_square_1024``.
    """

    if not isinstance(image, Image.Image):
        raise TypeError("to_square_768 expected a PIL.Image.Image instance")

    img = image.convert("RGB")
    target = 768

    used_mode = (mode or "pad").strip().lower()
    if used_mode not in ("pad", "crop", "stretch"):
        raise ValueError("mode must be one of: 'pad', 'crop', 'stretch'")

    resample = getattr(Image, "Resampling", Image).LANCZOS

    if used_mode == "stretch":
        return img.resize((target, target), resample=resample)

    if used_mode == "crop":
        w, h = img.size
        side = min(w, h)
        left = (w - side) // 2
        top = (h - side) // 2
        cropped = img.crop((left, top, left + side, top + side))
        return cropped.resize((target, target), resample=resample)

    w, h = img.size
    if w == 0 or h == 0:
        raise ValueError("Image has invalid dimensions")

    scale = min(target / w, target / h)
    new_w = max(1, int(round(w * scale)))
    new_h = max(1, int(round(h * scale)))
    resized = img.resize((new_w, new_h), resample=resample)

    canvas = Image.new("RGB", (target, target), background)
    offset = ((target - new_w) // 2, (target - new_h) // 2)
    canvas.paste(resized, offset)
    return canvas


def _pil_to_bytes(
    image: Image.Image,
    *,
    format: str,
    jpeg_quality: int = 85,
) -> bytes:
    """Encode a PIL image to bytes.

    Gemini token limits are easy to hit if you accidentally pass base64 as text.
    This helper makes it explicit that we're sending binary image bytes.
    """

    buf = io.BytesIO()
    fmt = (format or "PNG").upper()

    if fmt == "JPEG":
        # JPEG doesn't support alpha.
        image.convert("RGB").save(buf, format="JPEG", quality=jpeg_quality, optimize=True)
    else:
        image.save(buf, format=fmt)

    return buf.getvalue()

def gemini_direct_call(image: Image.Image, prompt: str) -> Image.Image:
    """Direct call to Gemini with an image and prompt.

    This is a low-level function that demonstrates how to send an image and
    prompt to Gemini's vision capabilities. It returns the raw response from
    the model, which may include text analysis or other insights based on the
    input image and prompt.

    Note: As of 2024, Gemini's vision capabilities are primarily focused on
    understanding and analyzing images rather than generating new images. This
    function is intended for validation or analysis purposes rather than
    stylization.
    """

    # Use the new google-genai client. (The older google.generativeai SDK is
    # still used elsewhere in this file for text/image understanding.)
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise RuntimeError("GEMINI_API_KEY is not set; cannot call Gemini.")

    client = google_genai.Client(api_key=api_key)

    # Reduce token usage: force a square 768x768 menu thumbnail input.
    sq = to_square_768(
        image,
        background=(255, 255, 255),
        mode=os.getenv("GEMINI_SQUARE_MODE") or "pad",
    )

    # IMPORTANT: do NOT pass base64 as a text part; that gets tokenized and can
    # exceed the 65k token limit. Send binary inline_data instead.
    mime = os.getenv("GEMINI_IMAGE_MIME") or "image/jpeg"
    if mime not in ("image/jpeg", "image/png"):
        mime = "image/jpeg"

    if mime == "image/png":
        img_bytes = _pil_to_bytes(sq, format="PNG")
    else:
        jpeg_q = int(os.getenv("GEMINI_JPEG_QUALITY") or "85")
        img_bytes = _pil_to_bytes(sq, format="JPEG", jpeg_quality=jpeg_q)

    print("The number of bytes in the image is", len(img_bytes))

    response = client.models.generate_content(
        model=os.getenv("GEMINI_IMAGE_EDIT_MODEL") or "gemini-2.5-flash-image",
        contents=[
            prompt,
            types.Part.from_bytes(data=img_bytes, mime_type=mime),
        ],
    )

    # Parse image output if present.
    for cand in getattr(response, "candidates", []) or []:
        content = getattr(cand, "content", None)
        for part in getattr(content, "parts", []) or []:
            inline = getattr(part, "inline_data", None)
            if inline and getattr(inline, "data", None):
                try:
                    return Image.open(io.BytesIO(inline.data)).convert("RGB")
                except Exception:
                    pass

    # Otherwise: surface text (if any) to logs and signal failure.
    try:
        print("Gemini returned non-image output:", getattr(response, "text", None))
    except Exception:
        pass
    return None

def run_pipeline(image: Image.Image) -> Image.Image:
    """Run the full pipeline and then attempt image-to-image generative editing.

    1) Remove and replace background with white.
    2) Apply lighting (gamma-based shadow lift).
    3) Call ``image_to_image_editing`` which attempts Imagen *image-to-image*.

    If the generative step fails for any reason, this returns the locally-processed image.
    """

    if not isinstance(image, Image.Image):
        raise TypeError("run_pipeline expected a PIL.Image.Image instance")

    base = replace_background_white(image)
    lit = lighting(base)

    provider = 'gemini'

    if provider in ("off", "none", "local"):
        return lit

    if provider in ("gemini", "gemini_direct", "google"):
        try:
            # Convert image to 1024 x 1024 first via our special function
            lit = to_square_1024(lit)
            edited = gemini_direct_call(
                lit,
                prompt=os.getenv("GEMINI_EDIT_PROMPT")
                or "Take this image and make a proper menu thumbnail to display to customers. Bright, clear colors with a white background. There should be minimal shadows on the food; however, there should be a slight shadow under the food to show depth.",
            )
            if isinstance(edited, Image.Image):
                return edited
            # Safety: never allow downstream to receive None/non-image.
            print("gemini_direct_call returned a non-image; falling back to local processing.")
            return lit
        except Exception as e:
            print(f"gemini_direct_call failed; falling back to local processing. ({e})")
            return lit

    if provider in ("openai", "dalle", "dall-e"):
        try:
            return stylize_with_openai_dalle_edit(lit)
        except Exception as e:
            print(f"stylize_with_openai_dalle_edit failed; falling back to local processing. ({e})")
            return lit

    # Default: Vertex
    try:
        return stylize_with_imagen_vertex(lit)
    except Exception as e:
        print(f"stylize_with_imagen_vertex failed; falling back to local processing. ({e})")
        return lit































































# Additional functions that could be useful for image processing pipelines/other image
# processing tasks.

def stylize_with_gemini(
    image: Image.Image,
    api_key: str | None = None,
    model: str | None = None,
    style_prompt: str | None = None,
) -> Image.Image:
    """Use Google's Gemini to analyze and validate food image quality.

    NOTE: As of 2024, Gemini models (like gemini-1.5-pro) primarily support
    text generation and image understanding, but not direct image-to-image
    transformation. This function validates the image using Gemini's vision
    capabilities and returns the input image if validation passes.

    For actual image stylization, this function currently serves as a 
    validation step. Future implementations could integrate with Imagen or
    other image generation APIs.

    Args:
        image: Pillow Image to validate.
        api_key: Gemini API key. If None, uses GEMINI_API_KEY env var.
        model: Gemini model name. If None, uses GEMINI_IMAGE_MODEL env var
               or falls back to "gemini-1.5-pro".
        style_prompt: Optional instruction string. If None, a default validation
                      prompt is used.

    Returns:
        The original Pillow Image (after validation).

    Raises:
        TypeError: if ``image`` is not a Pillow Image.
        RuntimeError: on configuration or API errors.
    """

    if not isinstance(image, Image.Image):
        raise TypeError("stylize_with_gemini expected a PIL.Image.Image instance")

    # Normalize and validate API key
    raw_api_key = api_key if api_key is not None else os.getenv("GEMINI_API_KEY")

    if not raw_api_key:
        raise RuntimeError("GEMINI_API_KEY is not set; cannot call Gemini.")

    if isinstance(raw_api_key, bool):
        raise RuntimeError("GEMINI_API_KEY must not be a boolean")

    api_key_str = str(raw_api_key)

    # Configure the SDK with the API key
    genai.configure(api_key=api_key_str)

    model_name = model or os.getenv("GEMINI_IMAGE_MODEL") or "gemini-1.5-flash"

    if style_prompt is None:
        style_prompt = (
            """Analyze this food image and confirm it meets these quality standards:
            1. The food is clearly visible and recognizable
            2. Colors appear natural and appetizing
            3. The image is well-lit with minimal harsh shadows
            4. The composition is suitable for a menu display
            Respond with 'APPROVED' if the image meets these standards, or describe any issues."""
        )

    try:
        # Initialize the model
        model_instance = genai.GenerativeModel(model_name)

        # Convert PIL Image to bytes for the SDK
        buf = io.BytesIO()
        image.save(buf, format="PNG")
        buf.seek(0)

        # Generate analysis with the image and prompt
        response = model_instance.generate_content(
            [
                style_prompt,
                {"mime_type": "image/png", "data": buf.read()}
            ],
            generation_config=genai.types.GenerationConfig(
                temperature=0.3,
            )
        )

        # Log the analysis (optional)
        analysis = response.text if hasattr(response, 'text') else "No analysis available"
        print(f"Gemini image analysis: {analysis}")

        # Return the original image (since Gemini doesn't generate new images)
        # In a future implementation, this could trigger additional processing
        # based on the analysis
        return image

    except Exception as e:
        # If Gemini validation fails, log but don't crash
        print(f"Gemini validation warning: {str(e)}")
        # Return the image anyway (graceful degradation)
        return image


def stylize_with_openai_dalle_edit(
    image: Image.Image,
    prompt: str | None = None,
    model: str | None = None,
    api_key: str | None = None,
    timeout_s: int = 180,
) -> Image.Image:
    """True image-in → image-out editing via OpenAI Images API.

    Uses raw REST + multipart upload. This is intentionally dependency-light
    and doesn't require the OpenAI SDK.

    Env vars:
      - OPENAI_API_KEY (required if api_key not passed)
      - OPENAI_IMAGE_MODEL (optional; defaults to "dall-e-2")
      - OPENAI_IMAGE_PROMPT (optional)

    Notes:
      - This function will raise on missing credentials.
      - If the request succeeds but the response shape is unexpected, it raises.
    """

    if not isinstance(image, Image.Image):
        raise TypeError("stylize_with_openai_dalle_edit expected a PIL.Image.Image instance")

    used_api_key = api_key or os.getenv("OPENAI_API_KEY")
    if not used_api_key:
        raise RuntimeError("OPENAI_API_KEY is not set; cannot call OpenAI Images edit.")

    used_model = model or os.getenv("OPENAI_IMAGE_MODEL") or "dall-e-2"
    used_prompt = prompt or os.getenv("OPENAI_IMAGE_PROMPT") or (
    "Take this image and make a proper menu thumbnail to display to customers. "
    "Bright, clear colors with a white background. There should be minimal shadows on the food; "
    "however, there should be a slight shadow under the food to show depth."
    )

    # OpenAI `size=1024x1024` works best when the input is already square.
    # Default to pad (no cropping) to preserve the food framing.
    square = to_square_1024(
        image,
        background=(255, 255, 255),
        mode=os.getenv("OPENAI_SQUARE_MODE") or "pad",
    )

    # OpenAI edits endpoint expects a PNG image.
    buf = io.BytesIO()
    square.convert("RGBA").save(buf, format="PNG")
    buf.seek(0)

    url = "https://api.openai.com/v1/images/edits"
    headers = {"Authorization": f"Bearer {used_api_key}"}

    # Multipart form: image file + prompt + model.
    files = {
        "image": ("image.png", buf, "image/png"),
    }
    data = {
        "model": used_model,
        "prompt": used_prompt,
        # Keep small + deterministic; tune later if needed.
        "size": "1024x1024",
        "n": "1",
        "response_format": "b64_json",
    }

    resp = requests.post(url, headers=headers, files=files, data=data, timeout=timeout_s)

    if resp.status_code >= 400:
        # Try to surface the JSON error message when possible.
        try:
            err = resp.json()
        except Exception:
            err = resp.text
        raise RuntimeError(f"OpenAI image edit failed (HTTP {resp.status_code}): {err}")

    try:
        payload = resp.json()
    except Exception as e:
        raise RuntimeError(f"OpenAI image edit returned non-JSON: {e}")

    data_list = payload.get("data")
    if not isinstance(data_list, list) or not data_list:
        raise RuntimeError(f"OpenAI image edit response missing data: {payload}")

    first = data_list[0]
    if not isinstance(first, dict) or "b64_json" not in first:
        raise RuntimeError(f"OpenAI image edit response missing b64_json: {payload}")

    try:
        out_bytes = base64.b64decode(first["b64_json"])
        return Image.open(io.BytesIO(out_bytes)).convert("RGB")
    except Exception as e:
        raise RuntimeError(f"Failed to decode OpenAI image output: {e}")

from google.auth.transport.requests import Request
from google.oauth2 import service_account


def stylize_with_imagen_vertex(
    image: Image.Image,
    location: str = "us-central1",
    model: str = "imagen-4.0-edit-001",
    prompt: str | None = None,
) -> Image.Image:
    """
    Image-to-image editing using Vertex AI Imagen.

    Requirements:
    - GOOGLE_APPLICATION_CREDENTIALS must point to a service account JSON
    - Vertex AI API must be enabled

    Returns modified PIL.Image or original image on failure.
    """

    if not isinstance(image, Image.Image):
        raise TypeError("Expected PIL.Image.Image")

    used_prompt = prompt or (
    "Take this image and make a proper menu thumbnail to display to customers. "
    "Bright, clear colors with a white background. There should be minimal shadows on the food; "
    "however, there should be a slight shadow under the food to show depth."
    )

    # Vertex Imagen edit models also tend to prefer square inputs.
    square = to_square_1024(
        image,
        background=(255, 255, 255),
        mode=os.getenv("VERTEX_SQUARE_MODE") or "pad",
    )

    # Encode input image
    buf = io.BytesIO()
    square.convert("RGB").save(buf, format="PNG")
    b64 = base64.b64encode(buf.getvalue()).decode("utf-8")

    # Config via env (so callers don't need to thread args everywhere)
    project_id = os.getenv("GCP_PROJECT_ID")
    if not project_id:
        raise RuntimeError("GCP_PROJECT_ID env var is required for Vertex Imagen")

    creds_path = os.getenv("GOOGLE_APPLICATION_CREDENTIALS")
    if not creds_path:
        raise RuntimeError("GOOGLE_APPLICATION_CREDENTIALS must point to a service account JSON")

    location = os.getenv("VERTEX_LOCATION") or location
    model = os.getenv("VERTEX_IMAGEN_MODEL") or model
    used_prompt = os.getenv("VERTEX_IMAGEN_PROMPT") or used_prompt

    # Load service account credentials
    credentials = service_account.Credentials.from_service_account_file(
        creds_path,
        scopes=["https://www.googleapis.com/auth/cloud-platform"],
    )

    # Refresh token
    credentials.refresh(Request())
    access_token = credentials.token

    # Construct Vertex endpoint
    endpoint = (
        f"https://{location}-aiplatform.googleapis.com/v1/"
        f"projects/{project_id}/locations/{location}/"
        f"publishers/google/models/{model}:predict"
    )

    headers = {
        "Authorization": f"Bearer {access_token}",
        "Content-Type": "application/json",
    }

    payload: dict[str, Any] = {
        "instances": [
            {
                "prompt": used_prompt,
                "image": {
                    "bytesBase64Encoded": b64
                },
            }
        ],
        "parameters": {
            "sampleCount": 1,
        },
    }

    try:
        resp = requests.post(endpoint, headers=headers, json=payload, timeout=120)
    except Exception as e:
        print(f"Vertex Imagen warning: request failed: {e}")
        return image

    if resp.status_code >= 400:
        print(f"Vertex Imagen warning: HTTP {resp.status_code}: {resp.text}")
        return image

    try:
        data = resp.json()
    except Exception:
        print("Vertex Imagen warning: non-JSON response")
        return image

    predictions = data.get("predictions")
    if isinstance(predictions, list) and predictions:
        first = predictions[0]
        if isinstance(first, dict):
            out_b64 = first.get("bytesBase64Encoded") or first.get("data")
            if isinstance(out_b64, str):
                try:
                    out_bytes = base64.b64decode(out_b64)
                    return Image.open(io.BytesIO(out_bytes)).convert("RGB")
                except Exception as e:
                    print(f"Vertex Imagen warning: decode failed: {e}")

    print("Vertex Imagen warning: unexpected response shape")
    return image