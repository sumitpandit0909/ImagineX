from imagekitio import ImageKit
from config.config import settings

imagekit = ImageKit(
    private_key=settings.IMAGEKIT_PRIVATE_KEY
)

def upload_file(file_bytes: bytes, file_name: str, folder: str = None, content_type: str = "image/png") -> str:
    """upload file to imagekit and return url"""
    result = imagekit.files.upload(
        file=file_bytes,
        file_name=file_name,
        use_unique_file_name=False,
        is_private_file=False,
        folder=folder
    )
    return result.url
