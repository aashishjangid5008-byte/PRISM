import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { authFetch } from "../lib/api";

interface Project {
  id: string;
  owner_id?: string;
  name: string;
  description: string | null;
  created_at?: string;
}

interface Dataset {
  id: string;
  project_id: string;
  name: string;
  row_count: number;
  schema_json: any[];
  created_at?: string;
  status: string;
}

interface ProjectsProps {
  onUploadProject?: (projectId: string, notice?: string) => void;
}

export default function Projects({ onUploadProject}: ProjectsProps) {
  const navigate = useNavigate();

  const [projects, setProjects] = useState<Project[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [datasetsLoading, setDatasetsLoading] = useState(false);
  const [deletingDatasetId, setDeletingDatasetId] = useState<string | null>(null);
  const [editingProject, setEditingProject] = useState<Project | null>(null);

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const res = await authFetch("/projects/");
      const result = await res.json().catch(() => []);

      if (res.status === 401) {
        navigate("/login");
        return;
      }

      if (!res.ok) {
        setError(result.detail || "Failed to load projects.");
        return;
      }

      setProjects(Array.isArray(result) ? result : []);
    } catch (err: any) {
      if (err?.message === "NOT_AUTHENTICATED") {
        navigate("/login");
      } else {
        setError("Could not connect to backend server.");
      }
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();

    setError("");
    setMessage("");

    if (!cleanName) {
      setError("Project name is required.");
      return;
    }

    setCreating(true);

    try {
      const res = await authFetch("/projects/", {
        method: "POST",
        body: JSON.stringify({
          name: cleanName,
          description: description.trim() || null,
        }),
      });

      const result = await res.json().catch(() => ({}));

      if (res.status === 401) {
        navigate("/login");
        return;
      }

      if (!res.ok) {
        setError(result.detail || "Failed to create project.");
        return;
      }

      setProjects((prev) => [result, ...prev]);
      setName("");
      setDescription("");
      setMessage(`Project "${result.name}" created.`);
    } catch (err: any) {
      if (err?.message === "NOT_AUTHENTICATED") {
        navigate("/login");
      } else {
        setError("Could not connect to backend server.");
      }
    } finally {
      setCreating(false);
    }
  };

  const handleViewProject = async (project: Project) => {
    setSelectedProject(project);
    setDatasets([]);
    setDatasetsLoading(true);
    setError("");

    try {
      const res = await authFetch(
        `/datasets/?project_id=${project.id}`
      );

      const result = await res.json();

      if (res.status === 401) {
        navigate("/login");
        return;
      }

      if (!res.ok) {
        setError(result.detail || "Failed to load datasets.");
        return;
      }

      setDatasets(result);

    } catch {
      setError("Could not load datasets.");
    } finally {
      setDatasetsLoading(false);
    }
  };

  const handleOpenUpload = (projectId: string) => {
    if (onUploadProject) {
      onUploadProject(projectId);
    } 
  };

  const handleDeleteDataset = async (dataset: Dataset) => {
      const confirmed = window.confirm(
        `Permanently delete "${dataset.name}"? This cannot be undone.`
      );

      if (!confirmed) return;

      setDeletingDatasetId(dataset.id);
      setError("");

      try {
        const res = await authFetch(`/datasets/${dataset.id}`, {
          method: "DELETE",
        });

        const result = await res.json();

        if (res.status === 401) {
          navigate("/login");
          return;
        }

        if (!res.ok) {
          setError(result.detail || "Failed to delete dataset.");
          return;
        }

        setDatasets(prev =>
          prev.filter(item => item.id !== dataset.id)
        );

        setMessage(`Dataset "${dataset.name}" deleted.`);

      } catch {
        setError("Could not delete dataset.");
      } finally {
        setDeletingDatasetId(null);
      }
    };

  const handleUpdate = async (project: Project, newName: string, newDescription: string) => {
    setError("");
    setMessage("");

    try {
      const res = await authFetch(`/projects/${project.id}`, {
        method: "PUT",
        body: JSON.stringify({
          name: newName,
          description: newDescription || null,
        }),
      });

      if (res.status === 401) {
        navigate("/login");
        return;
      }

      if (!res.ok) {
        const result = await res.json().catch(() => ({}));
        setError(result.detail || "Failed to update project.");
        return;
      }

      const updatedProject = await res.json();
      setProjects((prev) => prev.map((p) => (p.id === project.id ? updatedProject : p)));
      setMessage(`Project "${updatedProject.name}" updated.`);
    } catch (err: any) {
      if (err?.message === "NOT_AUTHENTICATED") {
        navigate("/login");
      } else {
        setError("Could not connect to backend server.");
      }
    }
  };

  const handleDelete = async (project: Project) => {
    const confirmed = window.confirm(
      `Delete "${project.name}"? This also deletes its datasets and dashboards.`
    );
    if (!confirmed) return;

    setDeletingId(project.id);
    setError("");
    setMessage("");

    try {
      const res = await authFetch(`/projects/${project.id}`, {
        method: "DELETE",
      });

      if (res.status === 401) {
        navigate("/login");
        return;
      }

      if (!res.ok) {
        const result = await res.json().catch(() => ({}));
        setError(result.detail || "Failed to delete project.");
        return;
      }

      setProjects((prev) => prev.filter((item) => item.id !== project.id));
      setMessage(`Project "${project.name}" deleted.`);
    } catch (err: any) {
      if (err?.message === "NOT_AUTHENTICATED") {
        navigate("/login");
      } else {
        setError("Failed to delete project.");
      }
    } finally {
      setDeletingId(null);
    }
  };

  const handleCopyId = async (projectId: string) => {
    try {
      await navigator.clipboard.writeText(projectId);
      setCopiedId(projectId);
      setTimeout(() => setCopiedId((prev) => (prev === projectId ? null : prev)), 1500);
    } catch {
      setError("Could not copy project ID to clipboard.");
    }
  };

  return (
  <div className="p-6 max-w-4xl mx-auto space-y-6">

    {/* Header */}
    <div className="bg-blue-600 text-white p-4 rounded-lg flex items-center justify-between">
      <div>
        <h1 className="text-xl font-bold">PRYSM - Projects</h1>
        <p className="text-sm text-blue-100">
          Create and manage workspaces for your datasets and dashboards.
        </p>
      </div>

      <button
        type="button"
        onClick={fetchProjects}
        disabled={loading}
        className="bg-blue-500 hover:bg-blue-700 text-white text-sm px-3 py-1.5 rounded disabled:opacity-50"
      >
        {loading ? "Loading..." : "Refresh"}
      </button>
    </div>

    {/* Create Project Form */}
    <form
      onSubmit={handleCreate}
      noValidate
      className="border border-slate-200 bg-white p-5 rounded-lg shadow-sm space-y-4"
    >
      <h2 className="text-lg font-semibold text-slate-900">
        Create New Project
      </h2>

      <div>
        <label
          htmlFor="project-name"
          className="block text-sm font-medium text-slate-700 mb-1"
        >
          Project Name
        </label>

        <input
          id="project-name"
          type="text"
          maxLength={120}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setError("");
          }}
          placeholder="e.g., Student Performance Analysis"
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        />
      </div>

      <div>
        <label
          htmlFor="project-description"
          className="block text-sm font-medium text-slate-700 mb-1"
        >
          Description (optional)
        </label>

        <textarea
          id="project-description"
          rows={2}
          maxLength={500}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Short note about what you are analyzing"
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        />
      </div>

      <button
        type="submit"
        disabled={creating}
        className="bg-blue-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50"
      >
        {creating ? "Creating..." : "Create Project"}
      </button>

      {error && (
        <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg p-3">
          {error}
        </p>
      )}

      {message && (
        <p className="text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg p-3">
          {message}
        </p>
      )}
    </form>

    {/* Projects List */}
    <div className="border border-slate-200 bg-white p-5 rounded-lg shadow-sm space-y-4">

      <h2 className="text-lg font-semibold text-slate-900">
        Your Projects ({projects.length})
      </h2>

      {loading ? (
        <p className="text-sm text-slate-500">Loading projects...</p>
      ) : projects.length === 0 ? (
        <p className="text-sm text-slate-500">
          No projects yet. Create one above before uploading datasets.
        </p>
      ) : (
        <div className="space-y-3">

          {projects.map((project) => (
            <div
              key={project.id}
              className="border border-slate-200 rounded-lg p-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"
            >

              <div className="space-y-1 min-w-0">
                <h3 className="font-semibold text-slate-900 break-words">
                  {project.name}
                </h3>

                {project.description && (
                  <p className="text-sm text-slate-600 break-words">
                    {project.description}
                  </p>
                )}

                <p className="text-xs text-slate-400 font-mono break-all">
                  ID: {project.id}
                  {project.created_at
                    ? ` • ${new Date(project.created_at).toLocaleDateString()}`
                    : ""}
                </p>
              </div>

              <div className="flex flex-wrap gap-2 shrink-0">

                <button
                  type="button"
                  onClick={() => handleCopyId(project.id)}
                  className="border border-slate-300 bg-white text-slate-700 text-sm px-3 py-1.5 rounded hover:bg-slate-50"
                >
                  {copiedId === project.id ? "Copied!" : "Copy ID"}
                </button>

                <button
                  type="button"
                  onClick={() => handleViewProject(project)}
                  className="bg-green-600 text-white text-sm px-3 py-1.5 rounded hover:bg-green-700"
                >
                  View
                </button>

                <button
                type="button"
                onClick={() => {
                  setEditingProject(project);
                  setName(project.name);
                  setDescription(project.description || "");
                  setError("");
                  setMessage("");
                }}
                title="Edit Project"
                className="border border-slate-300 bg-white text-slate-700 px-3 py-1.5 rounded hover:bg-slate-100"
              >
                ✏️
              </button>

                <button
                  type="button"
                  onClick={() => handleOpenUpload(project.id)}
                  className="bg-blue-600 text-white text-sm px-3 py-1.5 rounded hover:bg-blue-700"
                >
                  Upload Dataset
                </button>

                <button
                  type="button"
                  onClick={() => handleDelete(project)}
                  disabled={deletingId === project.id}
                  className="bg-red-600 text-white text-sm px-3 py-1.5 rounded hover:bg-red-700 disabled:opacity-50"
                >
                  {deletingId === project.id ? "Deleting..." : "Delete"}
                </button>

              </div>
            </div>
          ))}

        </div>
      )}
    </div>

    {/* View Project Modal */}
    {selectedProject && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">

        <div className="bg-white w-full max-w-2xl rounded-xl shadow-xl p-6 max-h-[85vh] overflow-y-auto">

          {/* Modal Header */}
          <div className="flex justify-between items-center mb-5">
            <h2 className="text-xl font-bold text-slate-900">
              Project Details
            </h2>

            <button
              type="button"
              onClick={() => setSelectedProject(null)}
              className="text-slate-500 hover:text-red-600 text-xl"
            >
              ✕
            </button>
          </div>

          {/* Project Information */}
          <div className="mb-6 space-y-2">
            <h3 className="font-semibold text-slate-800">
              {selectedProject.name}
            </h3>

            <p className="text-sm text-slate-600">
              {selectedProject.description || "No description available."}
            </p>
          </div>

          {/* Dataset Section */}
          <div>
            <h3 className="font-semibold text-slate-800 mb-3">
              Datasets ({datasets.length})
            </h3>

            {datasetsLoading ? (
              <p className="text-sm text-slate-500">
                Loading datasets...
              </p>
            ) : datasets.length === 0 ? (
              <p className="text-sm text-slate-500">
                No datasets uploaded to this project.
              </p>
            ) : (
              <div className="space-y-3">

                {datasets.map((dataset) => (
                  <div
                    key={dataset.id}
                    className="flex items-center justify-between border border-slate-200 rounded-lg p-3"
                  >

                    <div className="min-w-0">
                      <p className="font-medium text-slate-800 break-words">
                        {dataset.name}
                      </p>

                      <p className="text-xs text-slate-500 mt-1">
                        Rows: {dataset.row_count} |
                        Columns: {dataset.schema_json?.length ?? 0}
                      </p>

                      <p className="text-xs text-slate-400">
                        {dataset.created_at
                          ? new Date(dataset.created_at).toLocaleDateString()
                          : ""}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeleteDataset(dataset)}
                      disabled={deletingDatasetId === dataset.id}
                      className="text-red-600 hover:bg-red-50 border border-red-200 rounded px-3 py-1.5 text-sm disabled:opacity-50"
                    >
                      {deletingDatasetId === dataset.id ? "Deleting..." : "✕"}
                    </button>

                  </div>
                ))}

              </div>
            )}
          </div>

          {/* Modal Footer */}
          <div className="flex justify-end mt-6">
            <button
              type="button"
              onClick={() => setSelectedProject(null)}
              className="bg-slate-700 text-white px-4 py-2 rounded-lg hover:bg-slate-800"
            >
              Close
            </button>
          </div>

        </div>
      </div>
    )}
    {/* Edit Project Modal */}
          {editingProject && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
              <div className="bg-white w-full max-w-md rounded-xl shadow-xl p-6 space-y-4">

                <div className="flex justify-between items-center">
                  <h2 className="text-xl font-bold text-slate-900">
                    Edit Project
                  </h2>

                  <button
                    type="button"
                    onClick={() => setEditingProject(null)}
                    className="text-slate-500 hover:text-red-600 text-xl"
                  >
                    ✕
                  </button>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">
                    Project Name
                  </label>

                  <input
                    type="text"
                    maxLength={120}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">
                    Description
                  </label>

                  <textarea
                    rows={3}
                    maxLength={500}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2"
                  />
                </div>

                {error && (
                  <p className="text-sm text-red-600">{error}</p>
                )}

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingProject(null)}
                    className="border px-4 py-2 rounded-lg"
                  >
                    Cancel
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      await handleUpdate(
                        editingProject,
                        name.trim(),
                        description.trim()
                      );

                      setEditingProject(null);
                    }}
                    className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
                  >
                    Save Changes
                  </button>
                </div>

              </div>
            </div>
          )}

  </div>
);
}