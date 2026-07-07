import base64
import httpx
from openai import AsyncOpenAI
from config.config import settings
from config.utils import system_prompt_image,system_prompt_modify

client = AsyncOpenAI(
        api_key=settings.OPENROUTER_API_KEY,
        base_url="https://openrouter.ai/api/v1",
    )


systemPrompt = system_prompt_image()
systemPromptModify = system_prompt_modify()

async def generate_image(prompt:str, image_ratio:str)-> bytes:
    """
    Generate an image from a prompt
    requires prompt, size, system_prompt
    return image bytes
    """
    # Merge system prompt instructions and user prompt for standard text-to-image API
    
    
    url = "https://openrouter.ai/api/v1/images"
    headers = {
        "Authorization": f"Bearer {settings.OPENROUTER_API_KEY}",
        "Content-Type": "application/json"
    }
    payload = {
        "model": settings.OPENROUTER_IMAGE_MODEL,
        "system":systemPrompt,
        "prompt": prompt,
        "n": 1,
        "aspect_ratio": image_ratio
    }

    






    async with httpx.AsyncClient(timeout=60.0) as http_client:
        response = await http_client.post(url, headers=headers, json=payload)

    if response.status_code != 200:
        raise RuntimeError(f"OpenRouter Image API failed with status {response.status_code}: {response.text}")

    data = response.json()
    if "data" in data and len(data["data"]) > 0:
        b64_json = data["data"][0].get("b64_json")
        if b64_json:
            return base64.b64decode(b64_json)

    raise RuntimeError(f"No image data returned in OpenRouter response: {data}")

async def modify_prompt(prompt:str)-> str:
    """
    taken a prompt, modify it
    return modified prompt
    """
    response = await client.responses.create(
    model=settings.OPENROUTER_TEXT_MODEL,
    reasoning={"effort": "medium"},
    input=[
        {
            "role": "system",
            "content": systemPromptModify,
        },
        {
            "role": "user",
            "content": prompt
        }
    ])
    return response.output_text

