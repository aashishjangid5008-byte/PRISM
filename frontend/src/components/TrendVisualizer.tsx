import { useEffect, useMemo, useState } from "react";
import { authFetch } from "../lib/api";

interface TrendVisualizerProps {
  datasetId: string;
  columns: string[];
  schema: { column_name: string; data_type: string }[];
  totalRows: number;
  datasetName: string;
}

type ChartType = "line" | "bar" | "scatter";

interface HoverPoint {
  x_pct: number;
  y_pct: number;
  x_name: string;
  x_val: string;
  y_name: string;
  y_val: number;
  color: string;
}

interface ChartResult {
  image_base64: string;
  points: HoverPoint[];
}

export default function TrendVisualizer({
  datasetId,
  columns,
  schema,
  totalRows,
  datasetName,
}: TrendVisualizerProps) {
  const numericColumns = useMemo(() => {
    return schema
      .filter((s) => s.data_type === "integer" || s.data_type === "float")
      .map((s) => s.column_name);
  }, [schema]);

  const [xCol, setXCol] = useState<string>(() => columns[0] || "");
  const [yCols, setYCols] = useState<string[]>(() =>
    numericColumns.length > 0 ? [numericColumns[0]] : columns.slice(1, 2)
  );
  const [chartType, setChartType] = useState<ChartType>("line");
  const [maxPoints, setMaxPoints] = useState<number>(100);

  const [chartResult, setChartResult] = useState<ChartResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [hoveredPoint, setHoveredPoint] = useState<HoverPoint | null>(null);

  const toggleYCol = (col: string) => {
    setYCols((prev) =>
      prev.includes(col) ? (prev.length > 1 ? prev.filter((c) => c !== col) : prev) : [...prev, col]
    );
  };

  useEffect(() => {
    if (!datasetId || !xCol || yCols.length === 0) return;

    let cancelled = false;
    // Clear previous chart immediately when switching chart type or columns
    setChartResult(null);
    setHoveredPoint(null);
    setLoading(true);
    setError("");

    authFetch("/charts/render", {
      method: "POST",
      body: JSON.stringify({
        dataset_id: datasetId,
        x_col: xCol,
        y_cols: yCols,
        chart_type: chartType,
        max_points: maxPoints,
      }),
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.detail || "Failed to render chart.");
        }
        if (!cancelled) {
          setChartResult(data);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to render chart.");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [datasetId, xCol, yCols, chartType, maxPoints]);

  return (
    <div className="space-y-6">
      <div className="bg-white border border-gray-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-gray-800">
              Visualize Trend — {datasetName}
            </h2>
            <p className="text-sm text-gray-500">
              Rendered with Python Matplotlib. Hover over any data point to inspect X and Y values.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {(["line", "bar", "scatter"] as ChartType[]).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setChartType(type)}
                className={`px-3 py-1.5 rounded text-sm capitalize border ${
                  chartType === type
                    ? "bg-blue-600 text-white border-blue-600"
                    : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                }`}
              >
                {type}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-gray-100">
          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">
              X-Axis Column
            </label>
            <select
              value={xCol}
              onChange={(e) => setXCol(e.target.value)}
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm bg-white text-gray-800"
            >
              {columns.map((col) => (
                <option key={col} value={col}>
                  {col}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">
              Y-Axis Columns (select 1 or more)
            </label>
            <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto p-1.5 border border-gray-200 rounded bg-gray-50">
              {columns.map((col) => {
                const active = yCols.includes(col);
                return (
                  <button
                    key={col}
                    type="button"
                    onClick={() => toggleYCol(col)}
                    className={`px-2 py-1 rounded text-xs font-medium border ${
                      active
                        ? "bg-blue-600 text-white border-blue-600"
                        : "bg-white text-gray-700 border-gray-300 hover:bg-gray-100"
                    }`}
                  >
                    {col}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">
              Rows to Plot ({Math.min(maxPoints, totalRows)} of {totalRows})
            </label>
            <select
              value={maxPoints}
              onChange={(e) => setMaxPoints(Number(e.target.value))}
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm bg-white text-gray-800"
            >
              <option value={50}>First 50 rows</option>
              <option value={100}>First 100 rows</option>
              <option value={250}>First 250 rows</option>
              <option value={500}>First 500 rows</option>
              <option value={totalRows}>All {totalRows} rows</option>
            </select>
          </div>
        </div>
      </div>

      {/* Matplotlib Chart Area with Interactive Hover Overlay */}
      <div className="bg-white border border-gray-200 rounded-lg p-5">
        {loading ? (
          <div className="py-16 text-center text-gray-500 text-sm">
            Generating {chartType} chart with Matplotlib...
          </div>
        ) : error ? (
          <div className="py-16 text-center text-red-600 text-sm">{error}</div>
        ) : chartResult ? (
          <div className="relative inline-block w-full max-w-4xl mx-auto">
            <img
              src={chartResult.image_base64}
              alt={`${datasetName} ${chartType} chart`}
              className="w-full h-auto block select-none rounded"
            />

            {/* Interactive hover targets */}
            {chartResult.points.map((pt, idx) => (
              <div
                key={idx}
                onMouseEnter={() => setHoveredPoint(pt)}
                onMouseLeave={() => setHoveredPoint(null)}
                style={{
                  left: `${pt.x_pct}%`,
                  top: `${pt.y_pct}%`,
                }}
                className="absolute -translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-full cursor-pointer flex items-center justify-center group"
              >
                <span
                  className="w-2.5 h-2.5 rounded-full opacity-0 group-hover:opacity-100 ring-2 ring-white transition-opacity"
                  style={{ backgroundColor: pt.color }}
                />
              </div>
            ))}

            {/* Floating Tooltip */}
            {hoveredPoint && (
              <div
                style={{
                  left: `${Math.min(Math.max(hoveredPoint.x_pct, 12), 88)}%`,
                  top: `${Math.max(hoveredPoint.y_pct - 6, 4)}%`,
                }}
                className="absolute -translate-x-1/2 -translate-y-full z-20 pointer-events-none bg-gray-900 text-white text-xs rounded-lg px-3 py-2 shadow-lg whitespace-nowrap"
              >
                <div className="font-semibold text-gray-200">
                  {hoveredPoint.x_name}: <span className="text-white">{hoveredPoint.x_val}</span>
                </div>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span
                    className="inline-block w-2 h-2 rounded-full"
                    style={{ backgroundColor: hoveredPoint.color }}
                  />
                  <span className="text-gray-200">{hoveredPoint.y_name}:</span>
                  <span className="font-bold text-white">{hoveredPoint.y_val}</span>
                </div>
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
