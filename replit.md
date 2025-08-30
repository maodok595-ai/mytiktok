# Overview

SAMA-TIKTOK is a web application that allows users to download TikTok videos, automatically modify them to create original content, and prepare them for republishing. The application combines video downloading, AI-powered content transformation, and video editing capabilities to help users create monetizable content that complies with TikTok's originality requirements.

The system processes TikTok videos by trimming them to 60 seconds maximum, adding AI-generated narration, synchronized captions, visual effects, and watermarks to ensure the content is transformative and original.

# User Preferences

Preferred communication style: Simple, everyday language.

# System Architecture

## Frontend Architecture
- **Technology Stack**: Vanilla HTML5, CSS3, and JavaScript with Bootstrap 5.1.3 for responsive design
- **UI Framework**: Bootstrap with Font Awesome icons for modern, mobile-first interface
- **Design Pattern**: Single Page Application (SPA) with state-based view switching
- **Styling Approach**: CSS custom properties with gradient backgrounds and glassmorphism effects
- **Responsive Design**: Mobile-first approach using Bootstrap's grid system

## Backend Architecture
- **Framework**: FastAPI for high-performance asynchronous API development
- **Architecture Pattern**: RESTful API with background task processing
- **Job Management**: In-memory job status tracking with unique job IDs
- **File Organization**: Structured directory system (downloads/, temp/, static/)
- **Async Processing**: Background tasks for long-running video processing operations
- **Error Handling**: Comprehensive logging and exception management

## Video Processing Pipeline
- **Download Engine**: yt-dlp for TikTok video extraction
- **Video Editing**: MoviePy for video manipulation, trimming, and effects
- **Content Transformation**: 
  - Automatic video trimming to 60-second maximum
  - AI-generated narration integration
  - Synchronized caption generation
  - Visual effects and transitions
  - Watermark application for originality compliance

## Data Storage
- **File Storage**: Local filesystem for temporary and processed video files
- **Job Status**: In-memory dictionary storage for real-time job tracking
- **Session Management**: Stateless design with client-side job ID tracking

## API Design
- **Endpoints**: RESTful API with clear separation of concerns
- **Request/Response**: Pydantic models for data validation and serialization
- **Progress Tracking**: Real-time job status updates with progress indicators
- **File Serving**: Static file serving for processed video downloads

## Security and Compliance
- **Content Originality**: Multiple transformation layers to ensure TikTok monetization compliance
- **Watermarking**: Automatic branding for content attribution
- **URL Validation**: Client and server-side TikTok URL validation
- **File Management**: Automatic cleanup and temporary file handling

# External Dependencies

## Core Libraries
- **FastAPI**: Web framework for building the API
- **yt-dlp**: YouTube/TikTok video downloading library
- **MoviePy**: Video editing and processing library
- **Pydantic**: Data validation and serialization
- **uvicorn**: ASGI server for FastAPI deployment

## Frontend Dependencies
- **Bootstrap 5.1.3**: CSS framework via CDN
- **Font Awesome 6.0.0**: Icon library via CDN

## Planned Integrations
- **gTTS (Google Text-to-Speech)**: For AI-generated narration
- **OpenAI/AI Services**: For script generation and content analysis
- **TikTok API**: For potential direct publishing capabilities

## Infrastructure
- **Replit Platform**: Hosting and development environment
- **File System**: Local storage for video processing and serving
- **Static File Serving**: Built-in FastAPI static file capabilities

## Video Processing Tools
- **FFmpeg**: Underlying video processing engine (via MoviePy)
- **PIL/Pillow**: Image processing for watermarks and effects
- **Audio Processing Libraries**: For narration and audio manipulation