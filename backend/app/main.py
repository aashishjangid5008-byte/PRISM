from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from app.api.endpoints import datasets
from pydantic import BaseModel, EmailStr
from app.database import get_supabase_client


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
            "message": "Login successful!",
            "user": {
                "id": response.user.id,
                "email": response.user.email
            }
        }

    except HTTPException:
        raise

    except RuntimeError as error:
        print("Configuration error:", error)
        raise HTTPException(
            status_code=500,
            detail="Supabase is not configured correctly"
        )

    except Exception as error:
        print("Supabase authentication error:", error)
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password"
        )
