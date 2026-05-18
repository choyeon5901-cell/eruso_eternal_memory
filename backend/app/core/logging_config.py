import logging
from logging.handlers import TimedRotatingFileHandler
import os

LOG_DIR = "logs"
os.makedirs(LOG_DIR, exist_ok=True)

log_formatter = logging.Formatter(
    "%(asctime)s | %(levelname)s | %(name)s | %(message)s"
)

log_handler = TimedRotatingFileHandler(
    filename=f"{LOG_DIR}/app.log",
    when="midnight",      # 자정마다 분리
    interval=1,
    backupCount=30,       # 30일 보관
    encoding="utf-8"
)

log_handler.suffix = "%Y-%m-%d"
log_handler.setFormatter(log_formatter)

logger = logging.getLogger()
logger.setLevel(logging.INFO)

# 중복 방지
if not logger.handlers:
    logger.addHandler(log_handler)

# 콘솔 출력도 유지
console_handler = logging.StreamHandler()
console_handler.setFormatter(log_formatter)
logger.addHandler(console_handler)