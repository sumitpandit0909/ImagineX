import httpx
import asyncio
import os
from dotenv import load_dotenv

load_dotenv()

async def test():
    api_key = os.getenv("OPENROUTER_API_KEY")
    model = os.getenv("OPENROUTER_IMAGE_MODEL", "sourceful/riverflow-v2.5-fast")
    
    url = "https://openrouter.ai/api/v1/images"
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json"
    }
    
    payload = {
        "model": model,
        "prompt": "A small cute red apple on a desk",
        "n": 1,
        "aspect_ratio": "1:1"
    }
    
    print("Testing root payload...")
    async with httpx.AsyncClient() as client:
        response = await client.post(url, headers=headers, json=payload)
    print("Root payload status:", response.status_code)
    print("Root payload response:", response.text[:200])

if __name__ == "__main__":
    asyncio.run(test())
