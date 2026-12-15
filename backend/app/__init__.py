"""Doomsday Archive backend.

Loads backend/.env (KEY=VALUE lines) into the environment before any module reads it.
Real environment variables always win, so hosting dashboards can override the file.
"""
import os
from pathlib import Path

_env = Path(__file__).resolve().parent.parent / ".env"
if _env.exists():
    for _line in _env.read_text().splitlines():
        _line = _line.strip()
        if _line and not _line.startswith("#") and "=" in _line:
            _k, _v = _line.split("=", 1)
            os.environ.setdefault(_k.strip(), _v.strip().strip('"').strip("'"))
