from supabase import create_client,Client
from config import settings
from sqlmodel import SQLModel, create_engine, Session

engine = create_engine(
    settings.DATABASE_URL,
    echo=False,
    pool_pre_ping=True
    )

supabase :Client = create_client(
    settings.SUPABASE_URL,
    settings.SUPABASE_ANON_KEY

)

def create_tables():
    SQLModel.metadata.create_all(engine)

def get_session():
    with Session(engine) as session:
        yield session

