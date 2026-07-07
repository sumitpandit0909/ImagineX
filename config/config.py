from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    OPENROUTER_API_KEY: str
    OPENROUTER_TEXT_MODEL: str
    OPENROUTER_IMAGE_MODEL: str
    IMAGEKIT_PRIVATE_KEY: str
    IMAGEKIT_ENDPOINT: str
    IMAGEKIT_PUBLIC_KEY: str
    DATABASE_URL:str
    SUPABASE_URL: str
    SUPABASE_SECRET_KEY: str
    SUPABASE_ANON_KEY: str
    SUPABASE_JWT_SECRET:str

    model_config ={
        "env_file": ".env"
    }

settings= Settings()