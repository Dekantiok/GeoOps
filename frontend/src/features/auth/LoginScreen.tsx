import { useState } from "react";

import { login, fetchControlPoints } from "../../services/api";
import type { ControlPointCollection } from "../../types/api";

export default function LoginScreen({
  onAuthenticated,
}: {
  onAuthenticated: (token: string, collection: ControlPointCollection) => void;
}) {
  const [username, setUsername] = useState("alice");
  const [password, setPassword] = useState("alicepass1234");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const access = await login(username, password);
      const data = await fetchControlPoints(access);
      onAuthenticated(access, data);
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
        <p className="subtitle">Sign in to view control points</p>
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
