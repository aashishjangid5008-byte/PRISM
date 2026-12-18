from functools import lru_cache
import os
from pathlib import Path

from dotenv import load_dotenv
from supabase import Client, create_client

# Explicitly load backend/.env (from backend/app/core/database.py)
ENV_PATH = Path(__file__).resolve().parent.parent.parent / ".env"
load_dotenv(dotenv_path=ENV_PATH)

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_SERVICE_ROLE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY")


@lru_cache(maxsize=1)
def get_supabase_client() -> Client:
    if not SUPABASE_URL or not SUPABASE_SERVICE_ROLE_KEY:
        raise RuntimeError(
            f"Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY (checked {ENV_PATH})"
        )

    return create_client(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)