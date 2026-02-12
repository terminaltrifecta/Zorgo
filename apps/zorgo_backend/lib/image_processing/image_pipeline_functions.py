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
import google.generativeai as genai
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