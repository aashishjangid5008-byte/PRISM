import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { authFetch } from "../lib/api";
import TrendVisualizer from "../components/TrendVisualizer";

interface Project {
  id: string;
  name: string;
  description: string | null;
}

interface DatasetMeta {
  id: string;
  project_id: string;
  name: string;
  row_count: number;
  schema_json: { column_name: string; data_type: string }[];
  created_at?: string;
  status: string;
}

interface DatasetData {
  dataset_id: string;
  project_id: string;
  name: string;
  total_rows: number;
  total_columns: number;
  columns: string[];
  schema: { column_name: string; data_type: string }[];
  rows: Record<string, any>[];
}

type WorkspaceTab = "data" | "trend";

export default function ProjectWorkspace() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<WorkspaceTab>("data");
  const [project, setProject] = useState<Project | null>(null);
  const [datasets, setDatasets] = useState<DatasetMeta[]>([]);
  const [selectedDatasetId, setSelectedDatasetId] = useState<string | null>(null);
  const [datasetData, setDatasetData] = useState<DatasetData | null>(null);

  const [loading, setLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [showUploader, setShowUploader] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [error, setError] = useState("");

  const fetchDatasetData = useCallback(
    async (datasetId: string) => {
      setDataLoading(true);
      setError("");
      try {
        const res = await authFetch(`/datasets/${datasetId}/data`);
        if (res.status === 401) {
          navigate("/login");
          return;
        }
        const result = await res.json();
        if (!res.ok) {
          setError(result.detail || "Failed to load dataset rows.");
          return;
        }
        setDatasetData(result);
      } catch {
        setError("Could not connect to backend server.");
      } finally {
        setDataLoading(false);
      }
    },
    [navigate]
  );

  const loadWorkspace = useCallback(async () => {
    if (!projectId) return;
    setLoading(true);
    setError("");
    try {
      const [projRes, dsRes] = await Promise.all([
        authFetch(`/projects/${projectId}`),
        authFetch(`/datasets/?project_id=${projectId}`),
      ]);

      if (projRes.status === 401 || dsRes.status === 401) {
        navigate("/login");
        return;
      }

      if (!projRes.ok) {
        setError("Project not found.");
        return;
      }

      const projData = await projRes.json();
      const dsList: DatasetMeta[] = dsRes.ok ? await dsRes.json() : [];

      setProject(projData);
      setDatasets(Array.isArray(dsList) ? dsList : []);

      if (Array.isArray(dsList) && dsList.length > 0) {
        const firstId = dsList[0].id;
        setSelectedDatasetId(firstId);
        await fetchDatasetData(firstId);
      } else {
        setSelectedDatasetId(null);
        setDatasetData(null);
      }
    } catch {
      setError("Could not connect to backend server.");
    } finally {
      setLoading(false);
    }
  }, [projectId, navigate, fetchDatasetData]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const handleSelectDataset = async (datasetId: string) => {
    setSelectedDatasetId(datasetId);
    setSearchQuery("");
    await fetchDatasetData(datasetId);
  };

  const handleUpload = async () => {
    if (!selectedFile || !projectId) {
      setError("Please select a file first.");
      return;
    }

    setUploading(true);
    setError("");
    const formData = new FormData();
    formData.append("file", selectedFile);

    try {
      const res = await authFetch(`/datasets/upload/${projectId}`, {
        method: "POST",
        body: formData,
      });
      const result = await res.json();

      if (!res.ok) {
        setError(result.detail || "Upload failed.");
        return;
      }

      setSelectedFile(null);
      setShowUploader(false);
      await loadWorkspace();
      if (result.dataset_id) {
        setSelectedDatasetId(result.dataset_id);
        await fetchDatasetData(result.dataset_id);
      }
    } catch {
      setError("Could not connect to backend server.");
    } finally {
      setUploading(false);
    }
  };

  const filteredRows = datasetData
    ? searchQuery.trim()
      ? datasetData.rows.filter((row) =>
          datasetData.columns.some((col) =>
            String(row[col] ?? "")
              .toLowerCase()
              .includes(searchQuery.toLowerCase())
          )
        )
      : datasetData.rows
    : [];

  const navItems: { id: WorkspaceTab; label: string; icon: string }[] = [
    { id: "data", label: "Data View", icon: "▤" },
    { id: "trend", label: "Visualize Trend", icon: "📈" },
  ];

  return (
    <div className="flex min-h-screen bg-gray-50">
      {/* Left Sidebar */}
      <aside className="w-64 bg-white border-r border-gray-200 flex flex-col shrink-0">
        <div className="h-20 flex items-center justify-between px-5 border-b border-gray-100">
          <div>
            <h1 className="text-xl font-bold tracking-wide text-blue-600">PRISM</h1>
            <p className="text-xs text-gray-500 truncate max-w-[180px]">
              {project?.name || "Project"}
            </p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-2 mt-2">
          <button
            type="button"
            onClick={() => navigate("/home")}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm text-gray-600 hover:bg-gray-100 mb-4"
          >
            <span>←</span>
            <span>Back to Projects</span>
          </button>

          <p className="text-xs font-semibold text-gray-400 px-3 mb-2 tracking-wider">
            PROJECT WORKSPACE
          </p>

          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm transition-all ${
                activeTab === item.id
                  ? "bg-blue-50 text-blue-600 font-semibold"
                  : "text-gray-600 hover:bg-gray-100"
              }`}
            >
              <span className="text-lg">{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-20 bg-white border-b border-gray-200 px-6 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-gray-800">
              {project?.name || "Project Dashboard"}
            </h2>
            {project?.description && (
              <p className="text-xs text-gray-500">{project.description}</p>
            )}
          </div>

          {datasets.length > 0 && (
            <div className="flex items-center gap-3">
              <select
                value={selectedDatasetId || ""}
                onChange={(e) => handleSelectDataset(e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm bg-white text-gray-800"
              >
                {datasets.map((ds) => (
                  <option key={ds.id} value={ds.id}>
                    {ds.name} ({ds.row_count} rows)
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setShowUploader((prev) => !prev)}
                className="bg-blue-600 text-white text-sm px-4 py-2 rounded-lg hover:bg-blue-700"
              >
                + Add Data
              </button>
            </div>
          )}
        </header>

        <main className="flex-1 p-6 overflow-auto">
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
              {error}
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center h-64 text-gray-500 text-sm">
              Loading project workspace...
            </div>
          ) : datasets.length === 0 || showUploader ? (
            /* Centered Add Data Uploader */
            <div className="flex items-center justify-center min-h-[60vh]">
              <div className="bg-white border border-gray-200 rounded-xl p-8 max-w-lg w-full text-center space-y-5 shadow-sm">
                <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto text-2xl">
                  ⇧
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-800">
                    Add Data to {project?.name}
                  </h3>
                  <p className="text-sm text-gray-500 mt-1">
                    Upload Excel (.xlsx, .xls), CSV (.csv), or JSON (.json) files to inspect and visualize your data.
                  </p>
                </div>

                <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 bg-gray-50">
                  <input
                    type="file"
                    accept=".csv,.xlsx,.xls,.json"
                    onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                    className="block w-full text-sm text-gray-600 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                  />
                </div>

                <div className="flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={handleUpload}
                    disabled={uploading || !selectedFile}
                    className="bg-blue-600 text-white px-6 py-2.5 rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
                  >
                    {uploading ? "Uploading..." : "Upload & View Data"}
                  </button>
                  {datasets.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowUploader(false)}
                      className="border border-gray-300 text-gray-700 px-4 py-2.5 rounded-lg text-sm hover:bg-gray-50"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : dataLoading ? (
            <div className="flex items-center justify-center h-64 text-gray-500 text-sm">
              Loading dataset...
            </div>
          ) : activeTab === "trend" && datasetData ? (
            <TrendVisualizer
              datasetId={datasetData.dataset_id}
              columns={datasetData.columns}
              schema={datasetData.schema}
              totalRows={datasetData.total_rows}
              datasetName={datasetData.name}
            />
          ) : datasetData ? (
            /* Power BI-style Full Data Table View */
            <div className="bg-white border border-gray-200 rounded-lg flex flex-col">
              <div className="p-4 border-b border-gray-200 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4 text-sm text-gray-600">
                  <span className="font-semibold text-gray-800">{datasetData.name}</span>
                  <span>{datasetData.total_rows} rows</span>
                  <span>{datasetData.total_columns} columns</span>
                </div>

                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search rows..."
                  className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm w-64"
                />
              </div>

              <div className="overflow-auto max-h-[70vh]">
                <table className="min-w-full border-collapse text-sm">
                  <thead className="bg-gray-100 sticky top-0 z-10">
                    <tr>
                      <th className="border-b border-r border-gray-200 px-3 py-2 text-left text-xs font-semibold text-gray-500 w-12">
                        #
                      </th>
                      {datasetData.columns.map((col) => {
                        const colType = datasetData.schema.find(
                          (s) => s.column_name === col
                        )?.data_type;
                        return (
                          <th
                            key={col}
                            className="border-b border-r border-gray-200 px-3 py-2 text-left font-semibold text-gray-700 whitespace-nowrap"
                          >
                            <div>{col}</div>
                            {colType && (
                              <div className="text-[10px] font-normal text-gray-400 uppercase">
                                {colType}
                              </div>
                            )}
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRows.map((row, idx) => (
                      <tr key={idx} className="hover:bg-blue-50/40">
                        <td className="border-b border-r border-gray-100 px-3 py-1.5 text-xs text-gray-400">
                          {idx + 1}
                        </td>
                        {datasetData.columns.map((col) => (
                          <td
                            key={col}
                            className="border-b border-r border-gray-100 px-3 py-1.5 text-gray-700 whitespace-nowrap"
                          >
                            {row[col] !== null && row[col] !== undefined
                              ? String(row[col])
                              : ""}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </main>
      </div>
    </div>
  );
}
