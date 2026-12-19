import { useState } from "react";
import { authFetch } from "../lib/api";

interface DatasetUploadProps {
  selectedProjectId: string | null;
  notice: string;
  onGoToProjects: () => void;
}

export default function DatasetUpload({ selectedProjectId, notice: _notice, onGoToProjects }: DatasetUploadProps) {
  const [file, setFile] = useState<File | null>(null);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // 1. Upload CSV file
  const handleUpload = async () => {
    if (!file) {
      setError("Please select a file first.");
      return;
    }

    if (!selectedProjectId) {
      setError("Please select a project first.");
      return;
    }

    setLoading(true);
    setError("");

    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await authFetch(`/datasets/upload/${selectedProjectId}`, 
        {
        method: "POST",
        body: formData,
      });
      const result = await res.json();

      if (!res.ok) {
        setError(result.detail || "Upload failed");
      } else {
        setData(result);
      }
    } catch {
      setError("Could not connect to backend server.");
    } finally {
      setLoading(false);
    }
  };

  // 2. Delete dataset
  const handleDelete = async () => {
    if (!data) return;

    try {
  const res = await authFetch(`/datasets/${data.dataset_id}`, 
    {
      method: "DELETE"
    });

      if (!res.ok) {
        const result = await res.json();
        throw new Error(result.detail || "Failed to delete dataset.");
      }

      setData(null);
      setFile(null);

    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete dataset."
      );
    }
  };

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      {/* 1. HEADER */}
      <div className="bg-blue-600 text-white p-4 rounded-lg">
        <h1 className="text-xl font-bold">PRYSM - Dataset Upload</h1>
      </div>

      {/* 2. SELECT FILE OPTION */}
      <div className="border p-4 rounded-lg space-y-4">
        {!selectedProjectId && (
          <button
            onClick={onGoToProjects}
            className="text-blue-600 underline"
          >
            Go to Projects and select a project
          </button>
        )}
        <div className="bg-gray-300 p-1 text-black rounded">
        <input
          type="file"
          accept=".csv,.xlsx,.xls,.json"
          onChange={(e) => setFile(e.target.files?.[0] || null)}
          className="block"
        />
        </div>

        <button
          onClick={handleUpload}
          disabled={loading}
          className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? "Uploading..." : "Upload File"}
        </button>

        {error && <p className="text-red-600 text-sm">{error}</p>}
      </div>


      {/* 3. PREVIEW & 4. DELETE BUTTON */}
      {data && (
        <div className="border p-4 rounded-lg space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-bold text-lg">{data.filename}</h2>
              <p className="text-sm text-gray-600">
                Rows: {data.total_rows} | Columns: {data.total_columns}
              </p>
              <p className="text-sm text-gray-600">
              File Type: {data.file_type.toUpperCase()}
              </p>
              <p className="text-sm text-gray-600">
                <b>Schema:{" "}</b>
                {data.schema.map((column: any) => (
                  <span key={column.column_name} className="mr-2">
                    {column.column_name}:({column.data_type}) ||
                  </span>
                ))}
              </p>
            </div>
          

            {/* DELETE BUTTON */}
            <button
              onClick={handleDelete}
              className="bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700"
            >
              Delete Dataset
            </button>
          </div>

          {/* PREVIEW TABLE */}
          <div className="overflow-x-auto">
            <table className="w-full border-collapse border text-sm text-left">
              <thead>
                <tr className="bg-gray-100">
                  {data.columns.map((col: string) => (
                    <th key={col} className="border px-3 py-2">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.preview.map((row: any, index: number) => (
                  <tr key={index}>
                    {data.columns.map((col: string) => (
                      <td key={col} className="border px-3 py-2">
                        {row[col] ?? ""}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}