# Overall Structure

The core functions that actually process the image are in (1) lib/image_pipeline_functions (this folder). This folder also contains a test image.

The file (2) apps/zorgo_backend/api/ml_api/app/services/image_processing_pipeline.py contains a function with input (item_id, bytes), converts the bytes to an image, calls the final function in (1), and uploads the processed image to supabase.

The file (3) apps/zorgo_backend/api/ml_api/app/simple_main contains @app.post("/api/v1/image/process") which is the callable end-point for the front end. (JS Integration)

# Current Keys Needed

The image processing pipeline works, except that...
1. We need a Gemini API key, and
2. The supabase client needs to be configured in supabase_client.py.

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

# Key Questions to Answer

1. What is the easiest way to integrate item_id into the POST request? At present, I think a dropdown menu of their present items is best. If they will upload images as they insert items, the ML API (with supabase) will need to be updated accordingly.