from collections import deque
from pathlib import Path

from fastapi import APIRouter, Query

from app.logging_config import LOG_FILE


router = APIRouter(prefix="/api/system", tags=["System"])


@router.get("/logs")
def get_server_logs(lines: int = Query(200, ge=1, le=1000)):
    log_path = Path(LOG_FILE)
    if not log_path.exists():
        return {"log_file": str(log_path), "lines": []}

    with log_path.open("r", encoding="utf-8", errors="replace") as file:
        recent_lines = deque(file, maxlen=lines)

    return {
        "log_file": str(log_path),
        "lines": [line.rstrip("\n") for line in recent_lines],
    }
