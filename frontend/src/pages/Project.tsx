import { useState } from "react";

const API_URL = "http://localhost:8000/api/v1/projects";

export default function Project() {
  const [projectName, setProjectName] = useState("");
  const [projectDescription, setProjectDescription] = useState("");
  const [projects, setProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");  

  return (
    <h1>Projects</h1>
  )}