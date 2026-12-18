
import { useState } from "react";

import Project from "./Project";
import DatasetUpload from "./DatasetUpload";

function Home() {
  const [activePage, setActivePage] = useState("home");
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [uploadNotice, setUploadNotice] = useState("");
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNavigation = (page: string) => {
    setActivePage(page);
    setUploadNotice("");
    setMobileMenuOpen(false);
  };

  const handleOpenUploadForProject = (projectId: string, notice = "") => {
    setSelectedProjectId(projectId);
    setUploadNotice(notice);
    setActivePage("upload");
    setMobileMenuOpen(false);
  };

  const navigationItems = [
    { id: "home", label: "Home", icon: "⌂" },
    { id: "project", label: "Projects", icon: "▣" },
    { id: "upload", label: "Dataset Upload", icon: "⇧" },
  ];

  return (
    <div className="flex min-h-screen bg-gray-50">

      {/* Mobile overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 md:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed md:sticky top-0 left-0 z-50
          h-screen bg-white border-r border-gray-200
          flex flex-col transition-all duration-300
          ${collapsed ? "md:w-20" : "md:w-64"}
          w-64
          ${mobileMenuOpen
            ? "translate-x-0"
            : "-translate-x-full md:translate-x-0"}
        `}
      >

        {/* Logo */}
        <div className="h-20 flex items-center justify-between px-5 border-b border-gray-100">
          {!collapsed && (
            <h1 className="text-2xl font-bold tracking-wide text-blue-600">
              PRISM
            </h1>
          )}

          <button
            onClick={() => setCollapsed(!collapsed)}
            className="hidden md:block text-gray-500 hover:text-blue-600 text-xl"
            title="Toggle sidebar"
          >
            {collapsed ? "☰" : "✕"}
          </button>

          <button
            onClick={() => setMobileMenuOpen(false)}
            className="md:hidden text-gray-500 text-xl"
          >
            ✕
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-3 space-y-2 mt-4">

          {!collapsed && (
            <p className="text-xs font-semibold text-gray-400 px-3 mb-4 tracking-wider">
              WORKSPACE
            </p>
          )}

          {navigationItems.map((item) => (
            <button
              key={item.id}
              onClick={() => handleNavigation(item.id)}
              title={collapsed ? item.label : ""}
              className={`
                w-full flex items-center gap-4 px-4 py-3 rounded-lg
                transition-all duration-200
                ${
                  activePage === item.id
                    ? "bg-blue-50 text-blue-600 font-semibold"
                    : "text-gray-600 hover:bg-gray-100"
                }
              `}
            >
              <span className="text-xl">{item.icon}</span>

              {!collapsed && (
                <span className="text-sm whitespace-nowrap">
                  {item.label}
                </span>
              )}
            </button>
          ))}

        </nav>

        {/* Sidebar footer */}
        <div className="p-4 border-t border-gray-100">
          {!collapsed && (
            <p className="text-xs text-gray-400">
              PRISM Data Workspace
            </p>
          )}
        </div>

      </aside>

      {/* Main content */}
      <div className="flex-1 min-w-0">

        {/* Top header */}
        <header className="h-20 bg-white border-b border-gray-200 flex items-center px-5 md:px-8 gap-4">

          {/* Mobile menu button */}
          <button
            onClick={() => setMobileMenuOpen(true)}
            className="md:hidden text-gray-600 text-2xl"
          >
            ☰
          </button>

          <div>
            <h2 className="text-lg font-semibold text-gray-800">
              {activePage === "home"
                ? "Dashboard"
                : activePage === "project"
                ? "Projects"
                : "Dataset Upload"}
            </h2>

            <p className="text-xs text-gray-400">
              PRISM Workspace
            </p>
          </div>

        </header>

        {/* Page content */}
        <main className="p-5 md:p-8">

          {activePage === "home" && (
            <div className="min-h-[70vh] flex flex-col justify-center items-center text-center">

              <p className="text-sm font-semibold tracking-widest text-blue-600 mb-4">
                YOUR DATA. YOUR INSIGHTS.
              </p>

              <h1 className="text-4xl md:text-5xl font-bold text-gray-800">
                Welcome to PRISM
              </h1>

              <p className="text-gray-500 max-w-xl mt-5 leading-relaxed">
                Transform raw data into meaningful insights.
                Organize your projects, upload datasets, and
                explore your data in one workspace.
              </p>

            </div>
          )}

          {activePage === "project" && (
            <Project onUploadProject={handleOpenUploadForProject} />
          )}

          {activePage === "upload" && (
            <DatasetUpload
              selectedProjectId={selectedProjectId}
              notice={uploadNotice}
              onGoToProjects={() => handleNavigation("project")}
            />
          )}

        </main>

      </div>
    </div>
  );
}

export default Home;
