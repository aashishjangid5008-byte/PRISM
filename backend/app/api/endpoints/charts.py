import base64
from io import BytesIO
from typing import Literal

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.core.auth import get_current_user
from app.core.database import get_supabase_client

router = APIRouter()

COLORS = ["#2563eb", "#16a34a", "#dc2626", "#9333ea", "#ea580c", "#0891b2"]


class ChartRequest(BaseModel):
    dataset_id: str
    x_col: str
    y_cols: list[str]
    chart_type: Literal["line", "bar", "scatter"] = "line"
    max_points: int = 100


@router.post("/render")
def render_chart(req: ChartRequest, current_user: dict = Depends(get_current_user)):
    """Render a matplotlib chart for the selected dataset columns and return hover coordinates."""
    if not req.y_cols:
        raise HTTPException(status_code=400, detail="Select at least one Y-axis column.")

    supabase = get_supabase_client()
    ds_res = supabase.table("datasets").select("*").eq("id", req.dataset_id).execute()
    if not ds_res.data:
        raise HTTPException(status_code=404, detail="Dataset not found")

    dataset = ds_res.data[0]
    proj_res = (
        supabase.table("projects")
        .select("id")
        .eq("id", dataset["project_id"])
        .eq("owner_id", current_user["id"])
        .execute()
    )
    if not proj_res.data:
        raise HTTPException(status_code=403, detail="Not authorized to access this dataset")

    parquet_path = dataset.get("parquet_storage_path")
    if not parquet_path:
        raise HTTPException(status_code=404, detail="Processed dataset file not found")

    try:
        file_bytes = supabase.storage.from_("processed-datasets").download(parquet_path)
        df = pd.read_parquet(BytesIO(file_bytes))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to read dataset: {str(e)}")

    if req.x_col not in df.columns:
        raise HTTPException(status_code=400, detail=f"Column '{req.x_col}' not found.")

    sampled = df.head(max(1, req.max_points)).copy()
    x_indices = np.arange(len(sampled))
    x_labels = [str(v) if pd.notna(v) else "" for v in sampled[req.x_col]]

    fig, ax = plt.subplots(figsize=(9, 4.2), dpi=130)
    fig.patch.set_facecolor("white")
    ax.set_facecolor("#fafafa")

    plotted_series = []
    n_series = len(req.y_cols)
    bar_width = 0.8 / max(n_series, 1)

    for idx, y_col in enumerate(req.y_cols):
        if y_col not in sampled.columns:
            continue
        y_numeric = pd.to_numeric(sampled[y_col], errors="coerce")
        valid_mask = y_numeric.notna()
        if not valid_mask.any():
            continue

        color = COLORS[idx % len(COLORS)]
        vx = x_indices[valid_mask]
        vy = y_numeric[valid_mask].to_numpy()

        if req.chart_type == "line":
            ax.plot(vx, vy, label=y_col, color=color, linewidth=2, marker="o", markersize=4)
            coords_x = vx
        elif req.chart_type == "scatter":
            ax.scatter(vx, vy, label=y_col, color=color, alpha=0.8, s=36)
            coords_x = vx
        else:
            offset = (idx - (n_series - 1) / 2) * bar_width
            coords_x = vx + offset
            ax.bar(coords_x, vy, width=bar_width, label=y_col, color=color, alpha=0.85)

        plotted_series.append((y_col, color, coords_x, vy, vx))

    if not plotted_series:
        plt.close(fig)
        raise HTTPException(
            status_code=400,
            detail="No numeric data available for the selected Y-axis column(s).",
        )

    ax.set_xlabel(req.x_col, fontsize=10, fontweight="bold", color="#374151")
    ax.set_ylabel(", ".join(s[0] for s in plotted_series), fontsize=10, fontweight="bold", color="#374151")
    ax.set_title(f"{dataset['name']} — {req.chart_type.capitalize()} Chart", fontsize=11, fontweight="bold", color="#111827")
    ax.grid(True, linestyle="--", alpha=0.4)
    ax.legend(loc="best", frameon=True, fontsize=8)

    if len(x_labels) > 0:
        step = max(1, len(x_labels) // 8)
        tick_pos = x_indices[::step]
        tick_lbl = [x_labels[i][:14] + ("…" if len(x_labels[i]) > 14 else "") for i in tick_pos]
        ax.set_xticks(tick_pos)
        ax.set_xticklabels(tick_lbl, rotation=20, ha="right", fontsize=8)

    fig.tight_layout()
    fig.canvas.draw()

    # Compute exact percentage coordinates (0-100) for interactive hover tooltips
    fig_w, fig_h = fig.get_size_inches() * fig.dpi
    hover_points = []
    for y_col, color, coords_x, vy, orig_idx in plotted_series:
        for cx, cy, oi in zip(coords_x, vy, orig_idx):
            disp_x, disp_y = ax.transData.transform((float(cx), float(cy)))
            x_pct = (disp_x / fig_w) * 100.0
            y_pct = (1.0 - (disp_y / fig_h)) * 100.0
            hover_points.append({
                "x_pct": round(x_pct, 2),
                "y_pct": round(y_pct, 2),
                "x_name": req.x_col,
                "x_val": x_labels[int(oi)],
                "y_name": y_col,
                "y_val": round(float(cy), 4),
                "color": color,
            })

    buf = BytesIO()
    fig.savefig(buf, format="png", dpi=130)
    plt.close(fig)
    image_b64 = base64.b64encode(buf.getvalue()).decode("utf-8")

    return {
        "image_base64": f"data:image/png;base64,{image_b64}",
        "points": hover_points,
    }
