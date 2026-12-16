from io import BytesIO
from uuid import uuid4
import json
from fastapi import APIRouter, UploadFile, File, HTTPException
import pandas as pd

router = APIRouter()
uploaded_datasets: dict[str, dict] = {}

ALLOWED_EXTENSIONS = {".csv", ".xlsx", ".xls", ".json"}

def parse_file(filename: str,content: bytes)->pd.DataFrame:
    extension = filename.split(".")[-1].lower()
    if extension == "csv":
        return pd.read_csv(BytesIO(content))
    elif extension in {"xlsx", "xls"}:
        return pd.read_excel(BytesIO(content))
    elif extension == "json":
        return pd.read_json(BytesIO(content))
    else:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file format: {extension}. Allowed formats are: {', '.join(ALLOWED_EXTENSIONS)}"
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

@router.post("/upload")
async def upload_csv(file: UploadFile = File(...)):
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
    ext=file.filename.split(".")[-1].lower()

    dataset_id = str(uuid4())
    result = {
        "dataset_id": dataset_id,
        "filename": file.filename,
        "file_type": ext,
        "total_rows": len(df),
        "total_columns": len(df.columns),
        "columns": df.columns.tolist(),
        "schema": detect_column_types(df),
        "preview": json.loads(df.head(10).to_json(orient="records"))
    }
    uploaded_datasets[dataset_id] = result
    return result


@router.delete("/{dataset_id}")
def clear_dataset(dataset_id: str):
    if uploaded_datasets.pop(dataset_id, None) is None:
        raise HTTPException(status_code=404, detail="Dataset not found")
    return {"message": "Dataset cleared", "dataset_id": dataset_id}
