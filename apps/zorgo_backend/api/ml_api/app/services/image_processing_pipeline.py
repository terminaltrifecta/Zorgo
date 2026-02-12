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
    import logging
    logger = logging.getLogger(__name__)
    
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
        # log a warning but continue
        logger.warning(f"Failed to delete existing file at {path}: {e}")

    # Upload to Supabase storage
    try:
        # Note: ensure we don't pass raw booleans that could be forwarded
        # into HTTP headers by underlying clients. Convert to strings.
        resp = client.storage.from_(BUCKET_NAME).upload(
            path=path,
            file=processed_bytes,
            file_options={"contentType": "image/png", "upsert": "true"},
        )
        
        logger.info(f"Supabase upload response type: {type(resp)}")
        logger.info(f"Supabase upload response: {resp}")
        
        # Check for errors - resp might be a dict or an object
        if isinstance(resp, dict):
            if resp.get("error"):
                raise RuntimeError(f"Supabase upload error: {resp['error']}")
        elif hasattr(resp, 'error') and resp.error:
            raise RuntimeError(f"Supabase upload error: {resp.error}")
            
    except Exception as e:
        # Catch any upload errors and wrap them
        logger.error(f"Upload exception: {type(e).__name__}: {e}")
        raise RuntimeError(f"Failed to upload image to storage: {str(e)}")
    
    # Return only simple string types - no Supabase objects
    return str(BUCKET_NAME), str(path)