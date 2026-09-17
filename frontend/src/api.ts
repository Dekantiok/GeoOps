const API_BASE = "http://localhost:8000";

export interface ControlPointFeature {
  type: "Feature";
  id: number;
  geometry: {
    type: "Point";
    coordinates: [number, number];
  };
  properties: {
    project: number;
    project_code: string;
    name: string;
    code: string;
    elevation: number | null;
    horizontal_accuracy: number | null;
    vertical_accuracy: number | null;
    description: string;
    created_by: number | null;
    created_by_username: string | null;
    created_at: string;
    updated_at: string;
  };
}

export interface ControlPointCollection {
  type: "FeatureCollection";
  features: ControlPointFeature[];
}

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

export async function fetchControlPoints(token: string): Promise<ControlPointCollection> {
  const res = await fetch(`${API_BASE}/api/v1/control-points/`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error(`Failed to load control points: ${res.status}`);
  }
  return res.json();
}
