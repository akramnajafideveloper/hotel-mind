FROM python:3.12-slim

WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    HOST=0.0.0.0 \
    PORT=4173 \
    DATABASE_PATH=/app/data/hotel-mind.db

COPY server.py ./
COPY public ./public
RUN useradd --create-home hotelmind && mkdir -p /app/data && chown -R hotelmind:hotelmind /app
USER hotelmind

EXPOSE 4173
CMD ["python", "server.py"]
