# KEY UPDATES

**Config summary:**
- `run_pipeline(image: PIL.Image) -> PIL.Image` is the single entrypoint used by the ML API.
- Any AI calls (Gemini validation) are treated as **optional** and should never crash the pipeline. If the AI step fails, the pipeline returns the locally-processed image.

# Overall Structure

The core functions that process the image live in `apps/zorgo_backend/api/ml_api/app/services/image_pipeline_functions.py`. Dev scripts and fixtures live under `apps/zorgo_backend/api/ml_api/scripts/` (see `scripts/fixtures/` for a sample image path used by `test_pipeline.py`).

The file `apps/zorgo_backend/api/ml_api/app/services/image_processing_pipeline.py` contains a function with input bytes, converts the bytes to an image, calls `run_pipeline`, and uploads the processed image to Supabase.

The file `apps/zorgo_backend/api/ml_api/app/simple_main.py` contains `@app.post("/api/v1/image/process")` to interface with the Node backend.

The file `apps/zorgo_backend/api/main_service/src/routes/item-image.ts` contains the Node backend that is callable from the front end. (It has not been tested because of the error on line #64).

# How to use/integrate with the rest of the system

This system has a simple flow:

1) **Frontend → Node backend**
- The frontend uploads an image to the Node service.
- Node forwards the file to the Python ML API and includes the item id.

2) **Node backend → Python ML API**
- The Python ML API exposes:
  - `POST /api/v1/image/process?base_item_id=BASE_ITEM_ID`
  - Multipart form-data field: `file` (the uploaded image)

3) **Python ML API → Image pipeline → Supabase Storage**
- The ML API:
  1. parses uploaded bytes into a `PIL.Image`
  2. calls `run_pipeline(image)` from `apps/zorgo_backend/api/ml_api/app/services/image_pipeline_functions.py`
  3. saves the returned `PIL.Image` to PNG bytes
  4. uploads to Supabase Storage using `base_item_id` to determine the object path
  5. returns `{status, base_item_id, bucket, path}` to Node

## Where each piece lives (implementation map)

- **Core image processing (PIL in → PIL out):**
  - `apps/zorgo_backend/api/ml_api/app/services/image_pipeline_functions.py`
  - Entry function: `run_pipeline(image: PIL.Image) -> PIL.Image`

- **ML API service wrapper (bytes in → bytes out + upload):**
  - `apps/zorgo_backend/api/ml_api/app/services/image_processing_pipeline.py`
  - Function: accepts `raw_bytes`, converts to PIL, calls `run_pipeline`, uploads to Supabase

- **ML API HTTP endpoint (called by Node):**
  - `apps/zorgo_backend/api/ml_api/app/simple_main.py`
  - Route: `POST /api/v1/image/process?base_item_id=...`

- **Node backend endpoint (called by frontend):**
  - `apps/zorgo_backend/api/main_service/src/routes/item-image.ts`
  - Receives upload, then calls ML API route above, then stores `path` in DB

## Calling the pipeline end-to-end

### From the frontend (recommended)
- Upload the image to the Node backend route.
- Ensure Node includes the item id (either from a dropdown of existing items or a newly-created item).

### Directly calling the ML API (debugging)
You must provide:
- a query parameter `base_item_id`
- a multipart form field named `file`

Example (place a JPEG at the path shown, or use any local image):

```bash
curl -v -X POST "http://127.0.0.1:8000/api/v1/image/process?base_item_id=123" \
  -F "file=@apps/zorgo_backend/api/ml_api/scripts/fixtures/test-image-1.jpg"
```

You should receive JSON containing:
- `status`
- `base_item_id`
- `bucket`
- `path`

## Important behavior notes

- **Uploads always overwrite:** The processed image is uploaded to Supabase regardless of user approval. Uploading a new image for the same `base_item_id` will overwrite the previous processed image at that storage path.
- **Non-fatal processing errors:** If any step inside `run_pipeline` fails, the pipeline should return the most recent valid image (often the input image or the locally-processed result). Input parsing errors (e.g., invalid bytes) should raise a runtime error at the ML API layer.

# Errors

Any errors in the image processing pipeline result in the function from which that error originated being passed over (the output will be the same as the input). At worst, the original image will be returned.

Input errors will result in runtime errors.

# Backend Testing

1. **Configure environment variables for the ML API**
     - Ensure that the following are set correctly.
         - `SUPABASE_URL` = Supabase project URL.
         - `SUPABASE_KEY` = Supabase service role key.
         - `GEMINI_API_KEY` = Gemini API key.
         - Optionally `GEMINI_IMAGE_MODEL` (e.g. `gemini-1.5-pro`).

2. **Start the Python ML API locally**
     - From `apps/zorgo_backend/api/ml_api`:
         - `uvicorn app.simple_main:app --reload --host 0.0.0.0 --port 8000`

3. **Test the ML API image-processing endpoint directly**
     - From the repo root in another terminal:
         ```bash
         curl -v -X POST "http://127.0.0.1:8000/api/v1/image/process?base_item_id=[ITEM ID]" \
           -F "file=[PATH TO FILE]"
         ```
     - Verify the response JSON contains:
         - `status`,
         - `base_item_id`,
         - `bucket`,
         - `path`
     - In Supabase, confirm the image exists in the configured Storage bucket at the returned path.

4. **Start the Node main_service backend**
     - Ensure dependencies are installed:
         - From `apps/zorgo_backend/api/main_service`: `pnpm install`.
     - Run the service:
         - `pnpm dev`
     - Check `GET /health` on the configured port (default `http://localhost:3000/health`).

5. **Test the Node item-image upload endpoint**
     - From the repo root:
         ```bash
         curl -v -X POST "http://localhost:3000/item-image/123" \
           -F "file=@apps/zorgo_backend/api/ml_api/scripts/fixtures/test-image-1.jpg"
         ```
     - Verify the response JSON contains:
         - `status: "ok"`,
         - `itemId`,
         - `bucket`,
         - `path`.
     - In Supabase Postgres, confirm `items.image_path` for `item_id = 123` is set to the same `path`.

6. **Optional: repeat with different item IDs and images**
     - Use other `item_id` values and image files to ensure the flow works consistently.

# Key Questions to Answer

1. What is the easiest way to integrate item_id into the POST request? At present, I think a dropdown menu of their present items is best. If they will upload images as they insert items, the ML API (with supabase) will need to be updated accordingly.
