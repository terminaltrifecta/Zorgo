# apps/zorgo_backend/api/ml_api/app/services/image_processing_pipeline.py

from io import BytesIO
from typing import Tuple

from PIL import Image
from fastapi import logger

from apps.zorgo_backend.api.ml_api.app.core.supabase_client import get_supabase_client
from apps.zorgo_backend.lib.image_processing.image_pipeline_functions import run_pipeline

BUCKET_NAME = "product-images"

def process_and_store_item_image(item_id: int, raw_bytes: bytes) -> Tuple[str, str]:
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

    path = f"items/{item_id}/kiosk.png"

    # Delete any existing file at that path
    try:
        client.storage.from_(BUCKET_NAME).remove([path])
    except Exception as e:
        # log a warning
        logger.warning(f"Failed to delete existing file at {path}: {e}")

    resp = client.storage.from_(BUCKET_NAME).upload(
        path=path,
        file=processed_bytes,
        file_options={"contentType": "image/png", "upsert": True},
    )

    if isinstance(resp, dict) and resp.get("error"):
        raise RuntimeError(f"Supabase upload error: {resp['error']}")

    return BUCKET_NAME, path