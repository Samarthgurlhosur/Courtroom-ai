from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
import os
import logging
import traceback

from .config import settings
from .logger import setup_app_logging, log_event
from .api.cases import router as cases_router
from .api.sessions import router as sessions_router
from .api.gameplay import router as gameplay_router
from .api.custom_cases import router as custom_cases_router, UPLOAD_DIR
from .api.real_cases import router as real_cases_router, search_real_cases, search_real_cases_get, RealCaseSearchRequest
from .api.admin import router as admin_router
from .api.characters import router as characters_router
from .ai.provider import get_ai_status

logger = setup_app_logging()
log_event("INFO", "application_startup", app_name=settings.APP_NAME)

app = FastAPI(
    title=settings.APP_NAME,
    description="Backend API and State Machine for NYAYA AI — 3D Virtual Courtroom Game",
    version="1.0.0"
)

# Robust CORS Configuration: Allow localhost/127.0.0.1 on any port with credentials
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1)(:[0-9]+)?$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Global Diagnostic Exception Handler
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    error_msg = str(exc)
    tb = traceback.format_exc()
    logger.error(f"Unhandled Exception on {request.method} {request.url.path}: {error_msg}\n{tb}")
    return JSONResponse(
        status_code=500,
        content={
            "detail": f"Internal Server Error: {error_msg}",
            "path": request.url.path
        }
    )

# Register API routers
app.include_router(cases_router, prefix=settings.API_V1_STR)
app.include_router(sessions_router, prefix=settings.API_V1_STR)
app.include_router(gameplay_router, prefix=settings.API_V1_STR)
app.include_router(custom_cases_router, prefix=settings.API_V1_STR)
app.include_router(real_cases_router, prefix=settings.API_V1_STR)
app.include_router(admin_router, prefix=settings.API_V1_STR)
app.include_router(characters_router, prefix=settings.API_V1_STR)

# Mount uploaded media directory
if os.path.exists(UPLOAD_DIR):
    app.mount("/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")

@app.get(f"{settings.API_V1_STR}/ai/status")
def ai_status():
    return get_ai_status()

# Canonical & top-level Search Endpoints for Authentic Indian Court Judgments
@app.get(f"{settings.API_V1_STR}/search")
async def api_search_get(query: str = "", q: str = "", limit: int = 5):
    return await search_real_cases_get(query=query, q=q, limit=limit)

@app.post(f"{settings.API_V1_STR}/search")
async def api_search_post(req: RealCaseSearchRequest):
    return await search_real_cases(req)

@app.get("/search")
async def root_search_get(query: str = "", q: str = "", limit: int = 5):
    return await search_real_cases_get(query=query, q=q, limit=limit)

@app.post("/search")
async def root_search_post(req: RealCaseSearchRequest):
    return await search_real_cases(req)

@app.get("/")
def read_root():
    return {
        "app": settings.APP_NAME,
        "status": "online",
        "mode": settings.AI_PROVIDER,
        "docs": "/docs"
    }

@app.get("/health")
def health_check():
    return {"status": "healthy"}
