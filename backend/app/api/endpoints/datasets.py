from uuid import uuid4

from fastapi import APIRouter, UploadFile, File, HTTPException
import pandas as pd

router = APIRouter()
uploaded_datasets: dict[str, dict] = {}

@router.post("/upload")
async def upload_csv(file: UploadFile = File(...)):

    # Check file extension
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(
            status_code=400,
            detail="Only CSV files are allowed"
        )

    # Read CSV using Pandas
    try:
        df = pd.read_csv(file.file)

    except Exception:
        raise HTTPException(
            status_code=400,
            detail="Unable to read CSV file"
        )

    # Return dataset information
    dataset_id = str(uuid4())
    result = {
        "dataset_id": dataset_id,
        "filename": file.filename,
        "total_rows": len(df),
        "total_columns": len(df.columns),
        "columns": df.columns.tolist(),
        "preview": df.head(10).where(pd.notna(df.head(10)), None).to_dict(orient="records")
    }
    uploaded_datasets[dataset_id] = result
    return result


@router.delete("/{dataset_id}")
def clear_dataset(dataset_id: str):
    if uploaded_datasets.pop(dataset_id, None) is None:
        raise HTTPException(status_code=404, detail="Dataset not found")
    return {"message": "Dataset cleared", "dataset_id": dataset_id}
