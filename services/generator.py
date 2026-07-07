from services.openai import generate_image
from models.model import Image, Job, Status
from sqlmodel import Session, select, SQLModel
from services.imgaekit_services import upload_file
from config.db import engine
import logging
import asyncio

logger = logging.getLogger(__name__)

async def generate_single_image(image_id:str,prompt:str,image_ratio:str):
    #chage status to running
    with Session(engine) as session:
        img = session.get(Image, image_id)
        if img and img.status == Status.PENDING:
            img.status = Status.RUNNING
            session.add(img)
            session.commit()
    #generate image
    try:
        image_bytes =await generate_image(prompt,image_ratio)
        with Session(engine) as session:
            img = session.get(Image, image_id)
            job_id = img.job_id if img else None
        url = await asyncio.to_thread(
            upload_file,
            file_bytes=image_bytes,
            file_name=f"{image_id}.png",
            folder=f"{job_id}/"
        )
        with Session(engine) as session:
            img = session.get(Image, image_id)
            if img:
                img.image_url = url
                img.status = Status.COMPLETED
                session.add(img)
                session.commit()
        logger.info(f"image generated for {image_id}")

    except Exception as e:
        logger.error(f"error generating image for {image_id}")
        with Session(engine) as session:
            img = session.get(Image, image_id)
            if img:
                img.status = Status.FAILED
                img.error_message = str(e)[:300]
                session.add(img)
                session.commit()
        
    #upload image
    #change status to completed
    
async def process_job(job_id:str):
    #mark job as processing
    #find all images for job id
    #strt worker for each image
    #mark job as done or failed

    with Session(engine) as session:
        job = session.get(Job, job_id)
        if job:
            job.status = Status.RUNNING
            prompt = job.prompt
            image_ratio = job.image_ratio
            session.add(job)
            session.commit()
        else:
            logger.error(f"Job {job_id} not found to start processing")
            return
        statement = select(Image).where(Image.job_id==job_id)
        images = session.exec(statement).all()
        images_id = [img.id for img in images]

        tasks = [
            generate_single_image(img_id,prompt,image_ratio)
            for img_id in images_id
        ]
        await asyncio.gather(*tasks, return_exceptions=True)

        with Session(engine) as session:
            statement = select(Image).where(Image.job_id==job_id)
            images = session.exec(statement).all()
            all_failed = all(img.status == Status.FAILED for img in images)
            job = session.get(Job, job_id)
            if job:
                job.status = Status.FAILED if all_failed else Status.COMPLETED
                session.add(job)
                session.commit()    
        
