import asyncio
import base64
from config.config import settings
from services.openai import generate_image

async def test():
    print("Testing generate_image...")
    try:
        # Generate with a simple prompt
        img_bytes = await generate_image("A red apple on a table", "1:1")
        print(f"Success! Image bytes length: {len(img_bytes)}")
    except Exception as e:
        import traceback
        print("Failed with exception:")
        traceback.print_exc()

if __name__ == "__main__":
    asyncio.run(test())
