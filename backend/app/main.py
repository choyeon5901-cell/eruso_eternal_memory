import os
import logging
import time

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.api.assistive_features import router as assistive_router
from app.api.auth import router as auth_router
from app.api.memorial_room import router as memorial_room_router
from app.api.national_cemetery import router as national_cemetery_router
from app.api.security import router as security_router
from app.api.system import router as system_router
from app.logging_config import configure_logging
from app.db import Base, engine
import app.models


configure_logging()
logger = logging.getLogger("eruso.api")

app = FastAPI(title="ERUSO Eternal Memory API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def request_logging_middleware(request: Request, call_next):
    start_time = time.perf_counter()
    status_code = 500

    try:
        response = await call_next(request)
        status_code = response.status_code
        return response
    except Exception:
        logger.exception(
            "request error: method=%s path=%s",
            request.method,
            request.url.path
        )
        raise
    finally:
        elapsed_ms = (time.perf_counter() - start_time) * 1000
        logger.info(
            "request completed: method=%s path=%s status=%s duration_ms=%.2f client=%s",
            request.method,
            request.url.path,
            status_code,
            elapsed_ms,
            request.client.host if request.client else "-",
        )


BASE_DIR = os.path.dirname(os.path.abspath(__file__))
UPLOAD_DIR = os.path.join(BASE_DIR, "uploads")

if not os.path.exists(UPLOAD_DIR):
    os.makedirs(UPLOAD_DIR)

Base.metadata.create_all(bind=engine)

app.mount("/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")


# =========================
# Router 등록
# =========================
app.include_router(auth_router)
app.include_router(memorial_room_router)
app.include_router(assistive_router)
app.include_router(security_router)
app.include_router(system_router)
app.include_router(national_cemetery_router)


@app.get("/")
def root():
    logger.info("root endpoint checked")
    return {"message": "Eternal Memory API Running"}


@app.get("/test")
def test():
    return {"msg": "connected"}