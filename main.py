import os
import uuid
import asyncio
from fastapi import FastAPI, HTTPException, BackgroundTasks, UploadFile, File
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel
import yt_dlp
from moviepy import VideoFileClip, TextClip, CompositeVideoClip, AudioFileClip
import json
from typing import Dict, Any, Optional
import traceback
import logging
from gtts import gTTS
import tempfile
import shutil

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="SAMA-TIKTOK", description="TikTok Video Downloader and Editor")

# Create necessary directories
os.makedirs("downloads", exist_ok=True)
os.makedirs("temp", exist_ok=True)
os.makedirs("static", exist_ok=True)

# Mount static files
app.mount("/static", StaticFiles(directory="static"), name="static")

# In-memory storage for job status
job_status: Dict[str, Dict[str, Any]] = {}

class VideoRequest(BaseModel):
    url: str

class UploadResponse(BaseModel):
    job_id: str
    message: str

class JobStatusResponse(BaseModel):
    job_id: str
    status: str
    progress: int
    message: str
    download_url: Optional[str] = None
    error: Optional[str] = None

def update_job_status(job_id: str, status: str, progress: int, message: str, download_url: Optional[str] = None, error: Optional[str] = None):
    """Update job status in memory"""
    job_status[job_id] = {
        "status": status,
        "progress": progress,
        "message": message,
        "download_url": download_url,
        "error": error
    }

def download_tiktok_video(url: str, output_path: str) -> str:
    """Download TikTok video using yt-dlp"""
    try:
        ydl_opts = {
            'outtmpl': output_path,
            'format': 'best[ext=mp4]',
            'quiet': True,
            'no_warnings': True,
        }
        
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            info = ydl.extract_info(url, download=True)
            return output_path
    except Exception as e:
        logger.error(f"Error downloading video: {str(e)}")
        raise Exception(f"Failed to download video: {str(e)}")

def generate_narration_script(video_duration: float) -> str:
    """Generate a simple narration script based on video duration"""
    scripts = [
        "Voici une vidéo incroyable que je voulais partager avec vous!",
        "Regardez cette scène fascinante que j'ai découverte.",
        "Cette vidéo va vous surprendre, continuez à regarder!",
        "Voici quelque chose d'intéressant que vous devriez voir.",
        "Cette séquence est vraiment captivante, qu'en pensez-vous?"
    ]
    
    # Select script based on video duration
    if video_duration < 15:
        return scripts[0]
    elif video_duration < 30:
        return scripts[1]
    elif video_duration < 45:
        return scripts[2]
    else:
        return scripts[3] + " " + scripts[4]

def create_narration_audio(text: str, output_path: str) -> Optional[str]:
    """Create narration audio using gTTS"""
    try:
        tts = gTTS(text=text, lang='fr', slow=False)
        tts.save(output_path)
        return output_path
    except Exception as e:
        logger.error(f"Error creating narration: {str(e)}")
        return None

def process_video(input_path: str, output_path: str, job_id: str):
    """Process the video with modifications including narration and effects"""
    try:
        # Load the video
        update_job_status(job_id, "processing", 40, "Chargement de la vidéo...")
        video = VideoFileClip(input_path)
        
        # Trim video to maximum 60 seconds
        update_job_status(job_id, "processing", 45, "Découpage à 60 secondes max...")
        if video.duration > 60:
            video = video.subclipped(0, 60)
        
        # Generate narration script
        update_job_status(job_id, "processing", 50, "Génération de la narration IA...")
        narration_text = generate_narration_script(video.duration)
        
        # Create narration audio
        narration_audio_path = f"temp/{job_id}_narration.mp3"
        narration_path = create_narration_audio(narration_text, narration_audio_path)
        
        # Add narration audio if created successfully
        if narration_path and os.path.exists(narration_path):
            update_job_status(job_id, "processing", 55, "Ajout de la narration...")
            narration_audio = AudioFileClip(narration_path)
            # Mix with original audio at lower volume  
            narration_audio = narration_audio.with_volume_scaled(0.8)
            if video.audio:
                # Keep original audio in background
                video = video.with_audio(narration_audio)
            else:
                video = video.with_audio(narration_audio)
        
        # Create captions for narration
        update_job_status(job_id, "processing", 60, "Ajout des sous-titres...")
        caption = TextClip(text=narration_text, 
                          font_size=24, 
                          color='white',
                          stroke_color='black',
                          stroke_width=2)
        caption = caption.with_position(('center', 'bottom')).with_duration(min(5, video.duration))
        
        # Create watermark text
        update_job_status(job_id, "processing", 65, "Ajout du watermark...")
        watermark = TextClip(text="SAMA-TIKTOK", 
                           font_size=18, 
                           color='white',
                           stroke_color='black',
                           stroke_width=1)
        watermark = watermark.with_position(('right', 'bottom')).with_duration(video.duration)
        
        # Add visual effect: slight zoom
        update_job_status(job_id, "processing", 70, "Ajout d'effets visuels...")
        video = video.resized(1.02)
        
        # Composite video with all elements
        update_job_status(job_id, "processing", 75, "Composition vidéo finale...")
        final_video = CompositeVideoClip([video, caption, watermark])
        
        # Write the final video
        update_job_status(job_id, "processing", 85, "Sauvegarde de la vidéo modifiée...")
        final_video.write_videofile(
            output_path,
            codec='libx264',
            audio_codec='aac',
            temp_audiofile=f'temp/{job_id}_temp-audio.m4a',
            remove_temp=True,
            verbose=False,
            logger=None
        )
        
        # Clean up
        video.close()
        final_video.close()
        if narration_path and os.path.exists(narration_path):
            os.remove(narration_path)
        
        update_job_status(job_id, "completed", 100, "Vidéo traitée avec succès!", f"/download/{job_id}")
        
    except Exception as e:
        logger.error(f"Error processing video: {str(e)}")
        update_job_status(job_id, "error", 0, "Erreur lors du traitement", error=str(e))

async def process_video_async(url: str, job_id: str):
    """Async wrapper for video processing"""
    try:
        # Download video
        update_job_status(job_id, "downloading", 10, "Downloading TikTok video...")
        
        temp_input = f"temp/{job_id}_input.mp4"
        final_output = f"downloads/{job_id}_modified.mp4"
        
        # Download the video
        update_job_status(job_id, "downloading", 20, "Extraction de la vidéo TikTok...")
        await asyncio.get_event_loop().run_in_executor(
            None, download_tiktok_video, url, temp_input
        )
        
        update_job_status(job_id, "downloading", 30, "Téléchargement terminé, début du traitement...")
        
        # Process the video
        await asyncio.get_event_loop().run_in_executor(
            None, process_video, temp_input, final_output, job_id
        )
        
        # Clean up temp file
        if os.path.exists(temp_input):
            os.remove(temp_input)
            
    except Exception as e:
        logger.error(f"Error in async processing: {str(e)}")
        update_job_status(job_id, "error", 0, "Processing failed", error=str(e))

async def process_uploaded_video_async(input_path: str, job_id: str):
    """Async wrapper for uploaded video processing"""
    try:
        final_output = f"downloads/{job_id}_modified.mp4"
        
        update_job_status(job_id, "processing", 30, "Début du traitement vidéo...")
        
        # Process the video
        await asyncio.get_event_loop().run_in_executor(
            None, process_video, input_path, final_output, job_id
        )
        
        # Clean up temp file
        if os.path.exists(input_path):
            os.remove(input_path)
            
    except Exception as e:
        logger.error(f"Error in async processing: {str(e)}")
        update_job_status(job_id, "error", 0, "Erreur lors du traitement", error=str(e))

@app.get("/")
async def read_root():
    """Serve the main page"""
    return FileResponse("static/index.html")

@app.post("/upload", response_model=UploadResponse)
async def upload_video(background_tasks: BackgroundTasks, file: UploadFile = File(...)):
    """Upload and process video file"""
    try:
        # Validate file type
        if not file.content_type or not file.content_type.startswith('video/'):
            raise HTTPException(status_code=400, detail="Veuillez télécharger un fichier vidéo valide")
        
        # Generate unique job ID
        job_id = str(uuid.uuid4())
        
        # Save uploaded file
        file_extension = os.path.splitext(file.filename)[1] if file.filename else '.mp4'
        temp_input = f"temp/{job_id}_input{file_extension}"
        
        with open(temp_input, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
        
        # Initialize job status
        update_job_status(job_id, "queued", 0, "Vidéo téléchargée, traitement en cours...")
        
        # Start background processing
        background_tasks.add_task(process_uploaded_video_async, temp_input, job_id)
        
        return UploadResponse(job_id=job_id, message="Traitement démarré")
        
    except Exception as e:
        logger.error(f"Error uploading file: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/process", response_model=dict)
async def process_video_endpoint(request: VideoRequest, background_tasks: BackgroundTasks):
    """Start video processing"""
    try:
        # Validate URL
        if not request.url or "tiktok.com" not in request.url:
            raise HTTPException(status_code=400, detail="Invalid TikTok URL")
        
        # Generate unique job ID
        job_id = str(uuid.uuid4())
        
        # Initialize job status
        update_job_status(job_id, "queued", 0, "Job queued for processing...")
        
        # Start background processing
        background_tasks.add_task(process_video_async, request.url, job_id)
        
        return {"job_id": job_id, "message": "Processing started"}
        
    except Exception as e:
        logger.error(f"Error starting process: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/status/{job_id}", response_model=JobStatusResponse)
async def get_job_status(job_id: str):
    """Get job processing status"""
    if job_id not in job_status:
        raise HTTPException(status_code=404, detail="Job not found")
    
    status_data = job_status[job_id]
    return JobStatusResponse(
        job_id=job_id,
        status=status_data["status"],
        progress=status_data["progress"],
        message=status_data["message"],
        download_url=status_data.get("download_url"),
        error=status_data.get("error")
    )

@app.get("/download/{job_id}")
async def download_video(job_id: str):
    """Download the processed video"""
    if job_id not in job_status:
        raise HTTPException(status_code=404, detail="Job not found")
    
    if job_status[job_id]["status"] != "completed":
        raise HTTPException(status_code=400, detail="Video not ready for download")
    
    file_path = f"downloads/{job_id}_modified.mp4"
    
    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="Video file not found")
    
    return FileResponse(
        file_path,
        media_type="video/mp4",
        filename=f"sama_tiktok_modified_{job_id}.mp4"
    )

@app.get("/health")
async def health_check():
    """Health check endpoint"""
    return {"status": "healthy", "service": "SAMA-TIKTOK"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=5000)
