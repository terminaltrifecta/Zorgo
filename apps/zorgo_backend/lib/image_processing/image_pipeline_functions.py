'''
Image processing pipeline utilities.

- remove_background: uses rembg to remove the background from an image.
- replace_background_white: removes background and composites onto white.
- lighting: gamma-based shadow lift to brighten food photos.
- gemini_direct_call: image-to-image editing via Gemini.
- run_pipeline: orchestrates the full processing chain.
'''

import io
import logging
import os
from io import BytesIO

import numpy as np
from PIL import Image, ImageEnhance, ImageOps
from rembg import remove as rembg_remove

from google import genai as google_genai
from google.genai import types

logger = logging.getLogger(__name__)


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

    inv_gamma = 1.0 / gamma
    arr_gamma = np.power(arr, inv_gamma)

    lum = 0.2126 * arr[..., 0] + 0.7152 * arr[..., 1] + 0.0722 * arr[..., 2]

    base_weight = 1.0 - np.clip(lum, 0.0, 1.0)
    shadow_bias = 1.4
    weight = np.power(base_weight, shadow_bias)
    weight_3c = weight[..., None]

    out = arr * (1.0 - weight_3c) + arr_gamma * weight_3c

    out_lum = 0.2126 * out[..., 0] + 0.7152 * out[..., 1] + 0.0722 * out[..., 2]
    highlight_mask = np.clip((out_lum - 0.85) / 0.15, 0.0, 1.0)[..., None]
    preserve_factor = 0.5
    out = out * (1.0 - highlight_mask * preserve_factor) + arr * (highlight_mask * preserve_factor)

    out_img = Image.fromarray((np.clip(out, 0.0, 1.0) * 255).astype(np.uint8), mode="RGB")

    out_img = ImageEnhance.Contrast(out_img).enhance(1.05)
    out_img = ImageEnhance.Color(out_img).enhance(1.05)

    return out_img


def to_square_1024(
    image: Image.Image,
    background: tuple[int, int, int] = (255, 255, 255),
    mode: str = "pad",
) -> Image.Image:
    """Convert an image to exactly 1024x1024.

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


def to_square_768(
    image: Image.Image,
    background: tuple[int, int, int] = (255, 255, 255),
    mode: str = "pad",
) -> Image.Image:
    """Convert an image to exactly 768x768.

    Primarily used for Gemini calls to reduce token usage.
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
        image.convert("RGB").save(buf, format="JPEG", quality=jpeg_quality, optimize=True)
    else:
        image.save(buf, format=fmt)

    return buf.getvalue()


def gemini_direct_call(image: Image.Image, prompt: str) -> Image.Image:
    """Send an image and prompt to Gemini for image-to-image editing.

    Returns a new PIL Image on success, or None if Gemini did not
    return image data.
    """

    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise RuntimeError("GEMINI_API_KEY is not set; cannot call Gemini.")

    client = google_genai.Client(api_key=api_key)

    sq = to_square_768(
        image,
        background=(255, 255, 255),
        mode=os.getenv("GEMINI_SQUARE_MODE") or "pad",
    )

    # Send binary inline_data (not base64 text) to avoid token limit issues.
    mime = os.getenv("GEMINI_IMAGE_MIME") or "image/jpeg"
    if mime not in ("image/jpeg", "image/png"):
        mime = "image/jpeg"

    if mime == "image/png":
        img_bytes = _pil_to_bytes(sq, format="PNG")
    else:
        jpeg_q = int(os.getenv("GEMINI_JPEG_QUALITY") or "85")
        img_bytes = _pil_to_bytes(sq, format="JPEG", jpeg_quality=jpeg_q)

    logger.debug("Image payload size: %d bytes", len(img_bytes))

    response = client.models.generate_content(
        model=os.getenv("GEMINI_IMAGE_EDIT_MODEL") or "gemini-2.5-flash-image",
        contents=[
            prompt,
            types.Part.from_bytes(data=img_bytes, mime_type=mime),
        ],
    )

    for cand in getattr(response, "candidates", []) or []:
        content = getattr(cand, "content", None)
        for part in getattr(content, "parts", []) or []:
            inline = getattr(part, "inline_data", None)
            if inline and getattr(inline, "data", None):
                try:
                    return Image.open(io.BytesIO(inline.data)).convert("RGB")
                except Exception:
                    pass

    try:
        logger.warning("Gemini returned non-image output: %s", getattr(response, "text", None))
    except Exception:
        pass
    return None


def run_pipeline(image: Image.Image) -> Image.Image:
    """Run the full pipeline: background removal, lighting, and Gemini editing.

    1) Remove background and composite onto white.
    2) Apply gamma-based shadow lift.
    3) Resize to 1024x1024 and call Gemini for generative editing.

    Falls back to the locally-processed image if the generative step fails.
    """

    if not isinstance(image, Image.Image):
        raise TypeError("run_pipeline expected a PIL.Image.Image instance")

    base = replace_background_white(image)
    lit = to_square_1024(lighting(base))

    try:
        edited = gemini_direct_call(
            lit,
            prompt=os.getenv("GEMINI_EDIT_PROMPT")
            or "Take this image and make a proper menu thumbnail to display to customers. Bright, clear colors with a white background. There should be minimal shadows on the food; however, there should be a slight shadow under the food to show depth.",
        )
        if isinstance(edited, Image.Image):
            return edited
        logger.warning("gemini_direct_call returned a non-image; falling back to local processing.")
        return lit
    except Exception as e:
        logger.warning("gemini_direct_call failed; falling back to local processing. (%s)", e)
        return lit
