import base64
from imagekitio import ImageKit
from config.config import settings

imagekit = ImageKit(
    private_key=settings.IMAGEKIT_PRIVATE_KEY
)

def upload_file(file_bytes: bytes, file_name: str, folder: str = None, content_type: str = "image/png") -> str:
    """upload file to imagekit and return url"""
    # Convert bytes to base64 string to avoid SDK regex type errors
    base64_data = base64.b64encode(file_bytes).decode('utf-8')
    
    result = imagekit.files.upload(
        file=base64_data,
        file_name=file_name,
        use_unique_file_name=False,
        is_private_file=False,
        folder=folder
    )
    return result.url
