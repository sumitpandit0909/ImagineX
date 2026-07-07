import asyncio
import json
import logging
from models.auth import get_current_user, AuthenticatedUser
from fastapi import APIRouter, Depends, HTTPException, status
from typing import List
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlmodel import Session, select
from models.model import Job, Image, Status
from services.generator import generate_single_image, process_job
from services.openai import generate_image,modify_prompt
from config.db import get_session, supabase
from models.auth import AuthRequest,AuthResponse


logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api")

class JobRequestModel(BaseModel):
    prompt:str
    image_ratio:str
    num_images:int

class CreateJobResponseModel(BaseModel):
    job_id:str

class ImageResponseModel(BaseModel):
    id:int
    status:Status
    image_url:str
    error_message:str

class JobResponseModel(BaseModel):
    id:str
    prompt:str
    num_images:int
    image_ratio:str
    status:Status
    created_at:str
    images:List[ImageResponseModel]


@router.post("/jobs", response_model=CreateJobResponseModel)
async def create_job(request:JobRequestModel,session:Session=Depends(get_session),current_user: AuthenticatedUser = Depends(get_current_user)):
    if request.num_images not in [1,2]:
        raise HTTPException(status_code=400,detail="num_images must be 1 or 2")
    
    job= Job(
        prompt = request.prompt,
        num_images = request.num_images,
        image_ratio = request.image_ratio,
        user_id=current_user.id
    )
    session.add(job)

    images = [num for num in range(job.num_images)]
    for img_num in images:
        image = Image(
            job_id = job.id
        )
        session.add(image)
    session.commit()
    
    asyncio.create_task(process_job(job.id))

    return CreateJobResponseModel(job_id=job.id)


@router.get("/job/{job_id}", response_model=JobResponseModel)
async def get_job(job_id:str,session:Session=Depends(get_session),current_user: AuthenticatedUser = Depends(get_current_user) ):
    job = session.get(Job,job_id)
    if not job:
        raise HTTPException(status_code=404,detail="Job not found")
    
    if job.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You do not have access to this job")
    
    images = session.exec(select(Image).where(Image.job_id==job_id)).all()
    images_response=[]
    for img in images:
        images_response.append(ImageResponseModel(
            id=img.id,
            status=img.status,
            image_url=img.image_url,
            error_message=img.error_message
        ))
    return JobResponseModel(
        id=job.id,
        prompt=job.prompt,
        num_images=job.num_images,
        image_ratio=job.image_ratio,
        status=job.status,
        created_at=job.created_at,
        images=images_response
    )


@router.get("/job/{job_id}/stream")
async def stream_job(job_id:str):
    async def generate_event():
        from config.db import engine
        sent_images= set()

        while True:
            with Session(engine) as session:
                job = session.get(Job,job_id)
                if not job:
                    yield f"event: error\ndata: {json.dumps({'error':'job not found'})}\n\n"
                    return
                images = session.exec(
                    select(Image).where(Image.job_id==job_id)
                ).all()
                
                for img in images:
                    if img.id in sent_images:
                        continue
                    if img.status == Status.COMPLETED:
                       data = json.dumps({
                            "id":img.id,
                            "status":img.status,
                            "image_url":img.image_url
                        })
                       yield f"event: image ready \ndata: {data}\n\n"
                       sent_images.add(img.id)
                    elif img.status == Status.FAILED:
                        data = json.dumps({

                            "id":img.id,
                            "status":img.status,
                            "error_message":img.error_message
                        })
                        yield f"event: image failed \ndata: {data}\n\n"
                        sent_images.add(img.id)
                
                all_completed = all(img.status in (Status.COMPLETED,Status.FAILED) for img in images)
                
                if all_completed and len(sent_images) == len(images):
                    data = json.dumps({
                        "job_id":job.id,
                        "status":job.status
                    })
                    yield f"event: job completed \ndata: {data}\n\n"
                    return

            await asyncio.sleep(1.5)

    return StreamingResponse(
        generate_event(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        }
    )


@router.post("/auth/signup",response_model=AuthResponse)
async def signup(credentials:AuthRequest):
    try:
        response = supabase.auth.sign_up({
            "email":credentials.email,
            "password":credentials.password
        })
        
        return AuthResponse(
            access_token=response.session.access_token,
            refresh_token=response.session.refresh_token,
            user_id=response.user.id,
            email=response.user.email
        )
    
    except Exception as e :
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Registration failed: {str(e)}"
        )

@router.post("/auth/login",response_model= AuthResponse)
async def login_user(credentials:AuthRequest):
    try:
        response = supabase.auth.sign_in_with_password({
            "email":credentials.email,
            "password":credentials.password
        })

        return AuthResponse(
            access_token=response.session.access_token,
            refresh_token=response.session.refresh_token,
            user_id=response.user.id,
            email=response.user.email
        )
    except Exception as e:
        raise HTTPException(
            status_code =status.HTTP_401_UNAUTHORIZED,
            detail=f"Authentication failed:{str(e)}"
        )

@router.post("/modify-prompt")
async def modify(prompt:str):
    try:
        new_prompt = await modify_prompt(prompt)
        return {
            "status":"modified",
            "prompt": new_prompt
        }
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE,detail=f"Failed to modify prompt: {str(e)}")
