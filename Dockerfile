# Creature Forge in a small image. No key belongs in here: it is given when the container starts (see compose.yaml).
FROM python:3.13-alpine
LABEL org.opencontainers.image.title="Creature Forge" org.opencontainers.image.authors="Amine-LG" org.opencontainers.image.source="https://github.com/Amine-LG/jev-creature-forge" org.opencontainers.image.licenses="MIT AND CC-BY-4.0 AND CC-BY-SA-4.0 AND CC0-1.0 AND OFL-1.1"
WORKDIR /app
COPY requirements.txt constraints.txt ./
RUN pip install --no-cache-dir --no-compile -r requirements.txt -c constraints.txt && adduser -D -u 10001 forge && install -d -o forge /data
COPY backend backend
COPY jev_lab jev_lab
COPY library library
COPY static static
COPY LICENSE NOTICE ASSETS.md ./
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 FORGE_DATA_DIR=/data FORGE_BIND=0.0.0.0 FORGE_PORT=8050
USER forge
VOLUME /data
EXPOSE 8050
HEALTHCHECK --interval=30s --timeout=4s --start-period=10s CMD ["python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8050/', timeout=3)"]
CMD ["python", "-m", "backend.app"]
