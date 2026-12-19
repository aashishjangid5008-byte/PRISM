import os
from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware

from pydantic import BaseModel, EmailStr

from app.core.database import get_supabase_client
from app.api.endpoints import datasets
from app.api.endpoints import projects
from app.api.endpoints import charts
from app.core.auth import get_current_user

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

app.include_router(
    projects.router,
    prefix="/api/v1/projects",
    tags=["Projects"]
)

app.include_router(
    charts.router,
    prefix="/api/v1/charts",
    tags=["Charts"]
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
    email: EmailStr
    password: str


@app.post("/login")
async def login(user: LoginRequest):

    try:
        # Create Supabase client
        supabase = get_supabase_client()

        # Verify email and password with Supabase
        response = supabase.auth.sign_in_with_password({
            "email": str(user.email),
            "password": user.password
        })

        # Check authentication result
        if not response.user or not response.session:
            raise HTTPException(
                status_code=401,
                detail="Invalid email or password"
            )

        return {
            "access_token": response.session.access_token,
            "token_type": "bearer",
            "user_id": str(response.user.id),
            "email": response.user.email,
        }
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Authentication failed: {str(e)}"
        )


@app.get("/api/v1/me")
def get_me(current_user: dict = Depends(get_current_user)):
    """Test endpoint to verify JWT authentication."""
    return {
        "user_id": current_user["id"],
        "email": current_user["email"],
    }