import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from config.db import create_tables
from fastapi.middleware.cors import CORSMiddleware
from routes import router

logger = logging.getLogger(__name__)
@asynccontextmanager
async def lifespan(app):
    create_tables()
    yield
app = FastAPI(
    title="ImagineX",
    description="ImagineX is a fast and easy to use image generator",
    version="0.1.0",
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "*"  # For development; restrict to your Vercel domain in production
        # e.g., "https://imaginex.vercel.app"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)
