# Stage 1: build dependencies
FROM python:3.10 as builder

WORKDIR /app
COPY backend/requirements.txt .

RUN pip install --no-cache-dir --user -r requirements.txt

# Stage 2: runtime
FROM python:3.10

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

RUN useradd -m -u 1000 user
USER user

# Copy packages from builder
COPY --from=builder --chown=user /root/.local /home/user/.local
ENV PATH="/home/user/.local/bin:$PATH"

WORKDIR /app

# Copy backend contents into /app (so main.py is at /app/main.py)
COPY --chown=user backend/ .

EXPOSE 7860
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "7860"]
