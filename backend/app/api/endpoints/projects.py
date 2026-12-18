from fastapi import APIRouter, HTTPException, status, Depends
from pydantic import BaseModel, Field
from app.core.database import get_supabase_client

from app.core.auth import get_current_user

router = APIRouter()

class ProjectCreate(BaseModel):
    name: str = Field(
        ...,
        min_length=1,
        max_length=120,
        examples=["Student Analytics"]
    )

    description: str | None = Field(
        default=None,
        max_length=500
    )

@router.post("/", status_code=status.HTTP_201_CREATED)
def create_project(
    payload: ProjectCreate,
    current_user: dict = Depends(get_current_user),
):
    """Create a new PRYSM project workspace."""
    clean_name = payload.name.strip()
    if not clean_name:
        raise HTTPException(status_code=400, detail="Project name cannot be blank")

    clean_description = (payload.description or "").strip() or None
    supabase = get_supabase_client()

    record = {
        "owner_id": current_user["id"],
        "name": clean_name,
        "description": clean_description,
    }

    try:
        res = supabase.table("projects").insert(record).execute()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to create project: {str(e)}")

    if not res.data:
        raise HTTPException(status_code=500, detail="Project insert returned no data")

    return res.data[0]


@router.get("/")
def list_projects(current_user: dict = Depends(get_current_user)):
    """List all projects belonging to the current user."""
    supabase = get_supabase_client()
    owner_id = current_user["id"]

    res = (
        supabase.table("projects")
        .select("*")
        .eq("owner_id", owner_id)
        .order("created_at", desc=True)
        .execute()
    )
    return res.data


@router.get("/{project_id}")
def get_project(project_id: str, current_user: dict = Depends(get_current_user)):
    """Fetch a single project by ID."""
    supabase = get_supabase_client()
    owner_id = current_user["id"]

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

@router.put("/{project_id}")
def update_project(
    project_id: str,
    payload: ProjectCreate,
    current_user: dict = Depends(get_current_user),
):
    """Update a project's name and/or description."""
    clean_name = payload.name.strip()
    if not clean_name:
        raise HTTPException(status_code=400, detail="Project name cannot be blank")

    clean_description = (payload.description or "").strip() or None
    supabase = get_supabase_client()
    owner_id = current_user["id"]

    # Check if the project exists and belongs to the user
    existing = (
        supabase.table("projects")
        .select("id")
        .eq("id", project_id)
        .eq("owner_id", owner_id)
        .execute()
    )
    if not existing.data:
        raise HTTPException(status_code=404, detail="Project not found")

    # Update the project
    try:
        res = (
            supabase.table("projects")
            .update({"name": clean_name, "description": clean_description})
            .eq("id", project_id)
            .execute()
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to update project: {str(e)}")

    return res.data[0]

@router.delete("/{project_id}")
def delete_project(project_id: str, current_user: dict = Depends(get_current_user)):
    """Delete a project (cascades to its datasets and dashboards in PostgreSQL)."""
    supabase = get_supabase_client()
    owner_id = current_user["id"]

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