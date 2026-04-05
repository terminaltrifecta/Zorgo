#!/usr/bin/env python3
"""
Simple test script for the image processing pipeline.
Tests both with and without Gemini validation.

Place a sample image at scripts/fixtures/test-image-1.jpg for local runs.
"""

import os
import sys
from pathlib import Path

# ml_api package root (parent of scripts/)
_ml_api_root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(_ml_api_root))

from app.services.image_pipeline_functions import (
    remove_background,
    replace_background_white,
    lighting,
    gemini_direct_call,
    run_pipeline,
)

from PIL import Image


def test_pipeline():
    """Test the image processing pipeline."""

    test_image_path = _ml_api_root / "scripts" / "fixtures" / "test-image-1.jpg"

    if not test_image_path.exists():
        print(f"❌ Test image not found: {test_image_path}")
        print("   Add a JPEG at that path, or copy one into scripts/fixtures/.")
        return False

    print(f"✅ Loading test image: {test_image_path}")
    original = Image.open(test_image_path).convert("RGB")
    print(f"   Original size: {original.size}")

    # Test 1: Background removal
    print("\n🔄 Testing background removal...")
    try:
        no_bg = remove_background(original)
        print(f"   ✅ Background removed successfully (mode: {no_bg.mode})")
    except Exception as e:
        print(f"   ❌ Background removal failed: {e}")
        return False

    # Test 2: Replace with white
    print("\n🔄 Testing white background replacement...")
    try:
        white_bg = replace_background_white(original)
        print(f"   ✅ White background applied (mode: {white_bg.mode})")
    except Exception as e:
        print(f"   ❌ White background failed: {e}")
        return False

    # Test 3: Lighting adjustment
    print("\n🔄 Testing lighting adjustment...")
    try:
        lit = lighting(white_bg)
        print(f"   ✅ Lighting adjusted successfully")
    except Exception as e:
        print(f"   ❌ Lighting adjustment failed: {e}")
        return False

    # Test 4: Gemini validation (optional - will gracefully fail if no API key)
    print("\n🔄 Testing Gemini validation...")
    gemini_key = os.getenv("GEMINI_API_KEY")

    if not gemini_key:
        print("   ⚠️  GEMINI_API_KEY not set - skipping Gemini validation")
        print("   💡 Set GEMINI_API_KEY to test Gemini integration")
    else:
        try:
            validated = gemini_direct_call(lit, prompt="Validate this food image")
            print(f"   ✅ Gemini validation completed")
        except Exception as e:
            print(f"   ⚠️  Gemini validation failed (non-critical): {e}")

    # Test 5: Full pipeline
    print("\n🔄 Testing full pipeline...")
    try:
        result = run_pipeline(original)
        print(f"   ✅ Full pipeline completed successfully")
        print(f"   Final size: {result.size}, mode: {result.mode}")

        output_path = _ml_api_root / "scripts" / "fixtures" / "test_output.png"
        result.save(output_path)
        print(f"   💾 Saved result to: {output_path}")

    except Exception as e:
        print(f"   ❌ Full pipeline failed: {e}")
        import traceback
        traceback.print_exc()
        return False

    print("\n✅ All tests passed!")
    return True


if __name__ == "__main__":
    success = test_pipeline()
    sys.exit(0 if success else 1)
