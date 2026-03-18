from io import BytesIO
from typing import Tuple
import logging

from PIL import Image

from apps.zorgo_backend.api.ml_api.app.core.supabase_client import get_supabase_client
from apps.zorgo_backend.lib.image_processing.image_pipeline_functions import run_pipeline

logger = logging.getLogger(__name__)

BUCKET_NAME = "product-images"


def process_and_store_item_image(
    raw_bytes: bytes,
    *,
    base_item_id: int,
) -> Tuple[str, str]:
    """Run the pipeline and upload to Supabase; return (bucket, path)."""
    image = Image.open(BytesIO(raw_bytes)).convert("RGB")
    processed = run_pipeline(image)

    out_buf = BytesIO()
    processed.save(out_buf, format="PNG")
    out_buf.seek(0)
    processed_bytes = out_buf.read()

    client = get_supabase_client()
    if client is None:
        raise RuntimeError("Supabase client not configured")

    path = f"base_items/{base_item_id}/processed.png"

    # Delete any existing file at that path
    try:
        client.storage.from_(BUCKET_NAME).remove([path])
    except Exception as e:
        logger.warning(f"Failed to delete existing file at {path}: {e}")

    # Upload to Supabase storage
    try:
        # Note: ensure we don't pass raw booleans that could be forwarded
        # into HTTP headers by underlying clients. Convert to strings.
        resp = client.storage.from_(BUCKET_NAME).upload(
            path=path,
            file=processed_bytes,
            file_options={"content-type": "image/png", "x-upsert": "true"},
        )

        if isinstance(resp, dict) and resp.get("error"):
            raise RuntimeError(f"Supabase upload error: {resp['error']}")
        elif hasattr(resp, "error") and resp.error:
            raise RuntimeError(f"Supabase upload error: {resp.error}")

    except Exception as e:
        logger.error(f"Upload exception: {type(e).__name__}: {e}")
        raise RuntimeError(f"Failed to upload image to storage: {str(e)}")

    return str(BUCKET_NAME), str(path)
