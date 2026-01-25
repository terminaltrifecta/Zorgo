# KEY ERRORS

The image pipeline previously worked; however, after adding an authorization header for gemini, I get the error `{"detail":"Header value must be str or bytes, not <class 'bool'>"}%`, which I cannot make sense of because the `headers` variable has one key-value pair and the value is **clearly** a string, not a bool.                                                                             


# Overall Structure

The core functions that actually process the image are in (1) lib/image_pipeline_functions (this folder). This folder also contains a test image.

The file (2) apps/zorgo_backend/api/ml_api/app/services/image_processing_pipeline.py contains a function with input (item_id, bytes), converts the bytes to an image, calls the final function in (1), and uploads the processed image to supabase.

The file (3) apps/zorgo_backend/api/ml_api/app/simple_main contains @app.post("/api/v1/image/process") to interface with the node backend.

The file (4) apps/zorgo_backend/api/main_service/src/routes/item-image.ts contains the node backend that is callable from the front end. (It has not been tested because of the error on line #64).

# Current Keys Needed

The image processing pipeline has the required components, except that...
1. We need a Gemini API key, and

# How to use/integrate with the rest of the system

From the frontend, upload the image to the node backend, and call @app.post("/api/v1/image/process?item_id=ITEM_ID") to run the backend pipleline.

Note you must include ITEM_ID (in the post request).

Core run_pipeline Function: 

    Input: image (PIL)

    Output: image (PIL)

The ML API service function deals with uploading this to supabase by using item_id.

NOTE: The image is automatically uploaded to supabase, regardless of whether the user approves it or not. However, if they upload a new image, the processed version of that image will overwrite the original.

# Errors

Any errors in the image processing pipeline result in the function from which that error originated being passed over (the output will be the same as the input). At worst, the original image will be returned.

Input errors will result in a runtime error.

# Backend Testing

1. **Configure environment variables for the ML API**
     - Ensure that the following are set correctly.
         - `SUPABASE_URL` = Supabase project URL.
         - `SUPABASE_KEY` = Supabase service role key.
         - `GEMINI_API_KEY` = Gemini API key.
         - Optionally `GEMINI_IMAGE_MODEL` (e.g. `gemini-1.5-pro`).

2. **Start the Python ML API locally** 
     - From the repo root:
         - `python3.13 -m uvicorn apps.zorgo_backend.api.ml_api.app.simple_main:app --reload`
         - `Supabase client initialized successfully.` when the endpoint is hit.

3. **Test the ML API image-processing endpoint directly**
     - From the repo root in another terminal:
         - `curl -v -X POST "http://127.0.0.1:8000/api/v1/image/process?item_id=123" \`
             `  -F "file=@apps/zorgo_backend/lib/image_processing/test-image-1.jpg"`
     - Verify the response JSON contains:
         - `status`,
         - `item_id`,
         - `bucket`,
         - `path`
     - In Supabase, confirm the image exists in the configured Storage bucket at the returned path.

     THIS is where the error `{"detail":"Header value must be str or bytes, not <class 'bool'>"}% ` is occuring. I do not see how anything in the payload in the stylize_with_gemini function could be a bool.



4. **Start the Node main_service backend**
     - Ensure dependencies are installed:
         - From `apps/zorgo_backend/api/main_service`: `pnpm install`.
     - Run the service:
         - `pnpm dev`
     - Check `GET /health` on the configured port (default `http://localhost:3000/health`).

5. **Test the Node item-image upload endpoint**
     - From the repo root:
         - `curl -v -X POST "http://localhost:3000/item-image/123" \`
             `  -F "file=@apps/zorgo_backend/lib/image_processing/test-image-1.jpg"`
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