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

import numpy as np
import requests
from PIL import Image, ImageEnhance, ImageOps
from rembg import remove as rembg_remove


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

def stylize_with_gemini(
    image: Image.Image,
    api_key: str | None = None,
    model: str | None = None,
    style_prompt: str | None = None,
) -> Image.Image:
    """Use Google's Gemini image model to make the image look more professional.

    This function calls the Gemini "generative model" image editing endpoint.
    It sends the current image plus a textual instruction and expects back a
    base64-encoded image. The request/response schema is designed to be
    compatible with the Gemini REST API.

    Args:
        image: Pillow Image to stylize.
        api_key: Gemini API key. If None, uses GEMINI_API_KEY env var.
        model: Gemini model name. If None, uses GEMINI_IMAGE_MODEL env var
               or falls back to "gemini-1.5-pro".
        style_prompt: Optional instruction string. If None, a default prompt
                      suited for bright, professional QSR app photos is used.

    Returns:
        A new Pillow Image stylized by Gemini.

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

    model = model or os.getenv("GEMINI_IMAGE_MODEL") or "gemini-1.5-pro"

    if style_prompt is None:
        style_prompt = (
            """Take this image of food and make a proper menu thumbnail to display to customers. 
            Bright, clear colors with a white background. There should be minimal shadows on the food; 
            however, there should be a slight shadow under the food to show depth. Ensure the colors are vibrant and appetizing."""
        )

    # Gemini image endpoint (REST).
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"

    # Encode image as base64 PNG
    buf = io.BytesIO()
    image.save(buf, format="PNG")
    buf.seek(0)
    image_b64 = base64.b64encode(buf.read()).decode("utf-8")

    # Gemini expects a "contents" array with parts: text + inline_data
    payload = {
        "contents": [
            {
                "parts": [
                    {"text": style_prompt},
                    {
                        "inline_data": {
                            "mime_type": "image/png",
                            "data": image_b64,
                        }
                    },
                ]
            }
        ]
    }
    headers = {
        "Authorization": f"Bearer {api_key_str}",
    }

    # Debug: log header types and values to diagnose any non-string issues
    print(
        "DEBUG GEMINI headers:",
        {k: (type(v).__name__, repr(v)) for k, v in headers.items()},
    )

    resp = requests.post(
        url,
        json=payload,
        timeout=60,
        headers=headers,
    )


    if not resp.ok:
        raise RuntimeError(f"Gemini API error: {resp.status_code} {resp.text}")

    data = resp.json()

    try:
        # Gemini returns candidates[0].content.parts[], one of which should
        # contain inline_data for the generated image.
        parts = data["candidates"][0]["content"]["parts"]
        image_part = next(
            p for p in parts if "inline_data" in p and "data" in p["inline_data"]
        )
        out_b64 = image_part["inline_data"]["data"]
    except Exception as exc: 
        raise RuntimeError(f"Unexpected Gemini response format: {data}") from exc

    out_bytes = base64.b64decode(out_b64)
    out_buf = io.BytesIO(out_bytes)
    result = Image.open(out_buf).convert("RGB")

    return result


def run_pipeline(image: Image.Image) -> Image.Image:
    """Run the full pipeline and then stylize with Gemini.

    1) Remove and replace background with white.
    2) Apply lighting (gamma-based shadow lift).
    3) Call Gemini to refine to a professional, app-quality image.

    If Gemini fails for any reason, this returns the locally-processed image.
    """

    if not isinstance(image, Image.Image):
        raise TypeError("run_pipeline expected a PIL.Image.Image instance")

    base = replace_background_white(image)
    lit = lighting(base)

    try:
        return stylize_with_gemini(lit)
    except Exception:
        # Fallback to non-Gemini version if the API call fails
        # Include an error message that is printed to console
        print("Gemini API call failed; falling back to local processing.")
        return lit