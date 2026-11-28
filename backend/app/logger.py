import os
import re
import sys
import logging
from logging.handlers import RotatingFileHandler
from pathlib import Path
from typing import Any, Dict, Optional

# Log file path: backend/app.log
BACKEND_DIR = Path(__file__).resolve().parent.parent
LOG_FILE_PATH = BACKEND_DIR / "app.log"

def sanitize_val(val: Any, max_len: int = 200) -> str:
    """
    Sanitizes values to prevent log injection (strips newlines, carriage returns, control chars).
    Truncates to max_len.
    """
    if val is None:
        return "None"
    s = str(val)
    # Replace control characters and newlines
    s = re.sub(r'[\r\n\t]+', ' ', s)
    s = re.sub(r'[^\x20-\x7E]', '', s)
    s = s.strip()
    if len(s) > max_len:
        s = s[:max_len] + "..."
    # Quote if contains space or equals
    if " " in s or "=" in s or '"' in s:
        s = s.replace('"', '\\"')
        s = f'"{s}"'
    return s

class StructuredLogFormatter(logging.Formatter):
    """
    Standardizes log lines to: YYYY-MM-DD HH:MM:SS LEVEL message
    """
    def format(self, record: logging.LogRecord) -> str:
        record.asctime = self.formatTime(record, "%Y-%m-%d %H:%M:%S")
        return f"{record.asctime} {record.levelname} {record.getMessage()}"

_logger_initialized = False

def setup_app_logging() -> logging.Logger:
    global _logger_initialized
    root_logger = logging.getLogger("nyaya")
    
    if _logger_initialized:
        return root_logger

    root_logger.setLevel(logging.DEBUG)
    root_logger.propagate = False  # Avoid duplicate entries

    # Remove any existing handlers
    root_logger.handlers.clear()

    formatter = StructuredLogFormatter()

    # Rotating file handler (10 MB per file, up to 5 backups, UTF-8)
    try:
        file_handler = RotatingFileHandler(
            filename=str(LOG_FILE_PATH),
            maxBytes=10 * 1024 * 1024,
            backupCount=5,
            encoding="utf-8"
        )
        file_handler.setLevel(logging.DEBUG)
        file_handler.setFormatter(formatter)
        root_logger.addHandler(file_handler)
    except Exception as e:
        sys.stderr.write(f"Failed to initialize rotating file handler for {LOG_FILE_PATH}: {e}\n")

    # Console stream handler
    console_handler = logging.StreamHandler(sys.stdout)
    console_handler.setLevel(logging.INFO)
    console_handler.setFormatter(formatter)
    root_logger.addHandler(console_handler)

    _logger_initialized = True
    root_logger.info(f"stage=logger_initialized log_file={sanitize_val(str(LOG_FILE_PATH))}")
    return root_logger

app_logger = setup_app_logging()

def log_event(
    level: str,
    stage: str,
    request_id: Optional[str] = None,
    case_id: Optional[str] = None,
    **kwargs
):
    """
    Emits a structured log line in the exact standardized format:
    YYYY-MM-DD HH:MM:SS LEVEL request_id=... stage=... key=val ...
    """
    parts = []
    if request_id:
        parts.append(f"request_id={sanitize_val(request_id, 40)}")
    if case_id:
        parts.append(f"case_id={sanitize_val(case_id, 40)}")
    parts.append(f"stage={sanitize_val(stage, 50)}")

    for k, v in kwargs.items():
        if v is not None:
            parts.append(f"{k}={sanitize_val(v)}")

    msg = " ".join(parts)
    lvl = level.upper()
    if lvl == "DEBUG":
        app_logger.debug(msg)
    elif lvl == "WARNING":
        app_logger.warning(msg)
    elif lvl == "ERROR":
        app_logger.error(msg)
    else:
        app_logger.info(msg)
