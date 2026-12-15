# ── Stage 1: build the React frontend ────────────────────────────────
FROM node:22-alpine AS web
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

# ── Stage 2: FastAPI serves the API and the built site ───────────────
FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1
WORKDIR /app
COPY backend/requirements.txt backend/requirements.txt
RUN pip install -r backend/requirements.txt
COPY backend/ backend/
COPY --from=web /app/frontend/dist frontend/dist
# Unprivileged user; /data holds the SQLite DB (ephemeral on Render's free plan).
RUN useradd --create-home --uid 10001 app && mkdir -p /data && chown -R app /data /app/backend
USER app
WORKDIR /app/backend
ENV DOOMSDAY_DB=/data/doomsday.sqlite3 BACKUP_DIR=/data/backups PORT=8080
EXPOSE 8080
# Render injects $PORT. Client IPs are read by app/security.py (TRUST_PROXY=1), not uvicorn.
CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT}"]
