from sqlmodel import Field ,SQLModel,Relationship
from datetime import datetime
from typing import Optional, List
from enum import Enum
from config.utils import generate_uuid, generate_datetime

class Status(str, Enum):
    PENDING = "pending"
    RUNNING = "running"
    COMPLETED = "completed"
    FAILED = "failed"

class Image(SQLModel, table=True):
    id: str = Field(default_factory=generate_uuid, primary_key=True)
    job_id: str =Field(foreign_key="job.id")
    status:Status =Field(default=Status.PENDING)
    image_url: Optional[str] =None
    created_at: datetime = Field(default_factory=generate_datetime)
    error_message: Optional[str] =None
    
    job:Optional["Job"]=Relationship(back_populates="images")

class Job(SQLModel, table=True):
    id: str = Field(default_factory=generate_uuid, primary_key=True)
    prompt: str = Field(default="")
    num_images:int =Field(default=1,ge=1,le=2)
    image_ratio:str = Field(default="3:4")
    status:Status =Field(default=Status.PENDING)
    created_at:datetime=Field(default_factory=generate_datetime)
    user_id: str = Field(index=True)

    images:List[Image]=Relationship(back_populates="job")

    