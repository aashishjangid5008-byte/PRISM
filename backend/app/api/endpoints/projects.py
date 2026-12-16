from fastapi import APIRouter, Header, HTTPException, status
from pydantic import BaseModel, Field
from app.database import get_supabase_client

router = APIRouter()


class ProjectCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=120, examples=["Student Analytics"])
    description: str | None = Field(default=None, max_length=500)
    owner_id: str | None = Field(
        default=None,
        description="Optional during local testing; automatically resolved from Bearer token or test user if omitted."
    )


def resolve_owner_id(supabase, authorization: str | None, fallback_owner_id: str | None = None) -> str:
    """Resolve the user UUID from JWT header, explicit body field, or first Auth user (MVP fallback)."""
    # 1. Production / logged-in path: verify Supabase JWT from Authorization header
    if authorization and authorization.startswith("Bearer "):
        token = authorization.removeprefix("Bearer ").strip()
        try:
            user_res = supabase.auth.get_user(token)
            if user_res and user_res.user:
                return str(user_res.user.id)
        except Exception:
            raise HTTPException(status_code=401, detail="Invalid or expired access token")

    # 2. Explicit owner_id passed in request body (for Swagger testing)
    if fallback_owner_id:
        return fallback_owner_id

    # 3. Local dev fallback: grab the first user from Supabase Auth
    try:
        users_res = supabase.auth.admin.list_users()
        users = users_res if isinstance(users_res, list) else getattr(users_res, "users", [])
        if users:
            return str(users[0].id)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Could not look up Auth users: {str(e)}")

    raise HTTPException(
        status_code=400,
        detail="No user found. Create a user in Supabase Authentication -> Users first or pass owner_id."
    )


@router.post("/", status_code=status.HTTP_201_CREATED)
def create_project(
    payload: ProjectCreate,
    authorization: str | None = Header(default=None)
):
    """Create a new PRYSM project workspace."""
    clean_name = payload.name.strip()
    if not clean_name:
        raise HTTPException(status_code=400, detail="Project name cannot be blank")

    supabase = get_supabase_client()
    owner_id = resolve_owner_id(supabase, authorization, payload.owner_id)

    record = {
        "owner_id": owner_id,
        "name": clean_name,
        "description": payload.description.strip() if payload.description else None,
    }

    try:
        res = supabase.table("projects").insert(record).execute()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to create project: {str(e)}")

    if not res.data:
        raise HTTPException(status_code=500, detail="Project insert returned no data")

    return res.data[0]


@router.get("/")
def list_projects(authorization: str | None = Header(default=None)):
    """List all projects belonging to the current user."""
    supabase = get_supabase_client()
    owner_id = resolve_owner_id(supabase, authorization)

    res = (
        supabase.table("projects")
        .select("*")
        .eq("owner_id", owner_id)
        .order("created_at", desc=True)
        .execute()
    )
    return res.data


@router.get("/{project_id}")
def get_project(project_id: str, authorization: str | None = Header(default=None)):
    """Fetch a single project by ID."""
    supabase = get_supabase_client()
    owner_id = resolve_owner_id(supabase, authorization)

    res = (
        supabase.table("projects")
        .select("*")
        .eq("id", project_id)
        .eq("owner_id", owner_id)
        .execute()
    )
    if not res.data:
        raise HTTPException(status_code=404, detail="Project not found")

    return res.data[0]


@router.delete("/{project_id}")
def delete_project(project_id: str, authorization: str | None = Header(default=None)):
    """Delete a project (cascades to its datasets and dashboards in PostgreSQL)."""
    supabase = get_supabase_client()
    owner_id = resolve_owner_id(supabase, authorization)

    existing = (
        supabase.table("projects")
        .select("id")
        .eq("id", project_id)
        .eq("owner_id", owner_id)
        .execute()
    )
    if not existing.data:
        raise HTTPException(status_code=404, detail="Project not found")

    supabase.table("projects").delete().eq("id", project_id).execute()
    return {"message": "Project deleted", "project_id": project_id}