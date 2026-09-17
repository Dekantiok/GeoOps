import type { ControlPointCollection } from "../types/api";

const API_BASE = "http://localhost:8000";

export async function login(username: string, password: string): Promise<string> {
  const res = await fetch(`${API_BASE}/api/v1/auth/token/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  if (!res.ok) {
    throw new Error(`Login failed: ${res.status}`);
  }
  const data = await res.json();
  return data.access as string;
}

export async function fetchControlPoints(
  token: string,
): Promise<ControlPointCollection> {
  const res = await fetch(`${API_BASE}/api/v1/control-points/`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error(`Failed to load control points: ${res.status}`);
  }
  return res.json();
}
