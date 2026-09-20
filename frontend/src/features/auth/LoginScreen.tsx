import { useState } from "react";

import { useGeoOpsStore } from "../../app/store";
import { login, fetchProjects } from "../../services/api";

export default function LoginScreen() {
  const [username, setUsername] = useState("alice");
  const [password, setPassword] = useState("alicepass1234");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const setToken = useGeoOpsStore((s) => s.setToken);
  const setProjects = useGeoOpsStore((s) => s.setProjects);
  const setCurrentProject = useGeoOpsStore((s) => s.setCurrentProject);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const access = await login(username, password);
      const projects = await fetchProjects(access);
      const first = projects[0] ?? null;

      setToken(access);
      setProjects(projects);
      if (first) {
        setCurrentProject(first.id, first.name);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-screen">
      <form className="login-form" onSubmit={handleSubmit}>
        <h1>GeoOps</h1>
        <p className="subtitle">Sign in to view projects</p>
        <label>
          Username
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
          />
        </label>
        <label>
          Password
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
          />
        </label>
        <button type="submit" disabled={loading}>
          {loading ? "Signing in..." : "Sign in"}
        </button>
        {error && <p className="error">{error}</p>}
      </form>
    </div>
  );
}
