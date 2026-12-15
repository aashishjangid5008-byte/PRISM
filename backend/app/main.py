from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.endpoints import datasets
from pydantic import BaseModel


app = FastAPI(
    title="PRYSM API",
    description="Unified Data Analytics Platform",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(
    datasets.router,
    prefix="/api/v1/datasets",
    tags=["Datasets"]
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

class LoginRequest(BaseModel):
    username: str
    password: str

@app.post("/login")
async def login(user : LoginRequest):
    print("Username : ", user.username)

    return {
        "message" : "Login successful!",
        "username" : user.username
    }

