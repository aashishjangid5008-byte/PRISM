from fastapi import FastAPI

app = FastAPI(
    title="PRYSM API",
    description="Unified Data Analytics Platform",
    version="1.0.0"
)

@app.get("/")
def home():
    return {
        "message": "Welcome to PRYSM"
    }

@app.get("/health")
def health():
    return {
        "status": "healthy"
    }