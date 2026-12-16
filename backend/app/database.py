
import os
from pathlib import Path

from dotenv import load_dotenv
from supabase import create_client

# Explicitly load .env from the backend directory
ENV_PATH = Path(__file__).resolve().parent.parent / ".env"
load_dotenv(dotenv_path=ENV_PATH)

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_PUBLISHABLE_KEY = os.getenv("SUPABASE_PUBLISHABLE_KEY")


def get_supabase_client():

    if not SUPABASE_URL or not SUPABASE_PUBLISHABLE_KEY:
        raise RuntimeError("Supabase credentials are missing!")

    return create_client(
        SUPABASE_URL,
        SUPABASE_PUBLISHABLE_KEY
    )
