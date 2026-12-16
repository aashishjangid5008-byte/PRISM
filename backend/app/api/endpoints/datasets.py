from datetime import datetime, timezone
from io import BytesIO
from uuid import uuid4
import json
import os

from fastapi import APIRouter, UploadFile, File, Form, HTTPException
import pandas as pd

from app.database import get_supabase_client

router = APIRouter()

ALLOWED_EXTENSIONS = {".csv", ".xlsx", ".xls", ".json"}

def parse_file(filename: str,content: bytes)->pd.DataFrame:
    ext = os.path.splitext(filename.lower())[1]

    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{ext}'. Allowed: .csv, .xlsx, .xls, .json"
        )
    
    try:
        if ext == ".csv":
            return pd.read_csv(BytesIO(content))
        elif ext in {".xlsx", ".xls"}:
            return pd.read_excel(BytesIO(content))
        elif ext == ".json":
            return pd.read_json(BytesIO(content))
        else:
            raise HTTPException(
                status_code=400,
                detail=f"Unsupported file type '{ext}'. Allowed: .csv, .xlsx, .xls, .json"
            )
    except Exception as e:
        raise HTTPException(
            status_code=400,
            detail=f"Failed to parse file '{filename}': {str(e)}"
        )
    
def detect_column_types(df: pd.DataFrame) -> list[dict]:
    schema=[]
    for column in df.columns:
        dtype = df[column].dtype
        if pd.api.types.is_integer_dtype(dtype):
            col_type = "integer"
        elif pd.api.types.is_float_dtype(dtype):
            col_type = "float"
        elif pd.api.types.is_bool_dtype(dtype):
            col_type = "boolean"
        elif pd.api.types.is_datetime64_any_dtype(dtype):
            col_type = "datetime"
        else:
            col_type = "string"
        schema.append({"column_name": column, "data_type": col_type})
    return schema

def dataframe_to_parquet_bytes(df: pd.DataFrame) -> bytes:
    """Convert DataFrame to Parquet bytes safely."""
    parquet_df = df.copy()
    
    for col in parquet_df.select_dtypes(include=["object"]).columns:
        parquet_df[col] = parquet_df[col].where(parquet_df[col].isna(), parquet_df[col].astype(str))

    buf = BytesIO()
    parquet_df.to_parquet(buf, index=False)
    return buf.getvalue()

def resolve_project_id(supabase, provided_project_id: str | None, authorization: str) -> str:
    if provided_project_id:
        proj = supabase.table("projects").select("id").eq("id", provided_project_id).execute()
        if not proj.data:
            raise HTTPException(status_code=404, detail="Project not found")
        return provided_project_id
    query = supabase.table("projects").select("id").order("created_at", desc=True).limit(1)

    if authorization and authorization.startswith("Bearer "):
        token = authorization.removeprefix("Bearer ").strip()
        try:
            user_res = supabase.auth.get_user(token)
            if user_res.user:
                owner_id = user_res.user.id
                query = query.eq("owner_id", owner_id)
        except Exception as e:
            raise HTTPException(status_code=401, detail="Invalid authorization token")
        project_res = query.execute()
        if not project_res.data:
            raise HTTPException(status_code=404, detail="No projects found for the authenticated user")
        return project_res.data[0]["id"]

@router.post("/upload")
async def upload_csv(file: UploadFile = File(...),project_id: str | None = Form(None), authorization: str | None = Form(None)):
    if not file.filename:
        raise HTTPException(
            status_code=400,
            detail="No file uploaded"
        )
    
    content=await file.read()
    if not content:
        raise HTTPException(
            status_code=400,
            detail="Uploaded file is empty"
        )
    
    df = parse_file(file.filename, content)
    if df.empty:
        raise HTTPException(status_code=400, detail="File contains no data rows")

    supabase = get_supabase_client()
    target_project_id = resolve_project_id(supabase, project_id, authorization)
    
    dataset_id = str(uuid4())
    ext = os.path.splitext(file.filename.lower())[1].lstrip(".")
    raw_path = f"{target_project_id}/{dataset_id}_{file.filename}"
    parquet_path = f"{target_project_id}/{dataset_id}.parquet"
    parquet_bytes = dataframe_to_parquet_bytes(df)
    schema_json = detect_column_types(df)
    
    try:
        supabase.storage.from_("raw-datasets").upload(
            path=raw_path,
            file=content,
            file_options={"content-type": file.content_type or "application/octet-stream"}
        )
        supabase.storage.from_("processed-datasets").upload(
            path=parquet_path,
            file=parquet_bytes,
            file_options={"content-type": "application/octet-stream"}
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Storage upload failed: {str(e)}")

    # 3. Insert metadata row into PostgreSQL `datasets` table
    db_record = {
        "id": dataset_id,
        "project_id": target_project_id,
        "name": file.filename,
        "raw_storage_path": raw_path,
        "parquet_storage_path": parquet_path,
        "schema_json": schema_json,
        "row_count": len(df),
        "status": "ready"
    }

    try:
        supabase.table("datasets").insert(db_record).execute()
    except Exception as e:
        # Roll back uploaded files if DB insert fails
        supabase.storage.from_("raw-datasets").remove([raw_path])
        supabase.storage.from_("processed-datasets").remove([parquet_path])
        raise HTTPException(status_code=500, detail=f"Database insert failed: {str(e)}")

    supabase.table("processing_jobs").insert({
        "dataset_id": dataset_id,
        "status": "completed",
        "completed_at": datetime.now(timezone.utc).isoformat()
    }).execute()
    
    # 4. Return response matching your React preview UI
    return {
        "dataset_id": dataset_id,
        "project_id": target_project_id,
        "filename": file.filename,
        "file_type": ext,
        "total_rows": len(df),
        "total_columns": len(df.columns),
        "columns": [str(col) for col in df.columns],
        "schema": schema_json,
        "preview": json.loads(df.head(10).to_json(orient="records"))
    }

@router.get("/")
def list_datasets(project_id: str | None = None):
    supabase = get_supabase_client()
    query = supabase.table("datasets").select("*").order("created_at", desc=True)

    if project_id:
        query = query.eq("project_id", project_id)

    res = query.execute()
    return res.data

@router.delete("/{dataset_id}")
def clear_dataset(dataset_id: str):
    supabase = get_supabase_client()

    # Fetch dataset metadata to get storage paths
    dataset_res = supabase.table("datasets").select("*").eq("id", dataset_id).execute()
    if not dataset_res.data:
        raise HTTPException(status_code=404, detail="Dataset not found")

    dataset = dataset_res.data[0]
    raw_path = dataset.get("raw_storage_path")
    parquet_path = dataset.get("parquet_storage_path")

    # Delete files from Supabase Storage
    try:
        if raw_path:
            supabase.storage.from_("raw-datasets").remove([raw_path])
        if parquet_path:
            supabase.storage.from_("processed-datasets").remove([parquet_path])
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to delete files from storage: {str(e)}")

    # Delete the dataset record from PostgreSQL
    try:
        supabase.table("datasets").delete().eq("id", dataset_id).execute()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to delete dataset record: {str(e)}")

    return {"message": "Dataset and associated files deleted successfully."}