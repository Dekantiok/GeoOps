import type { ControlPointCollection } from "../types/api";
import type { AssetCollection, AssetCondition, AssetType } from "../types/asset";
import type { Layer, LayerFeatureCollection } from "../types/layer";
import type { Project } from "../types/project";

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

export async function fetchProjects(token: string): Promise<Project[]> {
  const res = await fetch(`${API_BASE}/api/v1/projects/`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error(`Failed to load projects: ${res.status}`);
  }
  return res.json();
}

export async function importGeoJSON(
  token: string,
  projectId: number,
  name: string,
  file: File,
): Promise<unknown> {
  const form = new FormData();
  form.append("project", String(projectId));
  form.append("name", name);
  form.append("file", file);

  const res = await fetch(`${API_BASE}/api/v1/layers/import/`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });

  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      typeof body === "object" && body !== null
        ? JSON.stringify(body)
        : `Import failed: ${res.status}`;
    throw new Error(message);
  }
  return body;
}

export async function fetchLayers(
  token: string,
  projectId: number,
): Promise<Layer[]> {
  const res = await fetch(`${API_BASE}/api/v1/layers/?project=${projectId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error(`Failed to load layers: ${res.status}`);
  }
  return res.json();
}

export async function fetchLayerFeatures(
  token: string,
  layerId: number,
): Promise<LayerFeatureCollection> {
  const res = await fetch(`${API_BASE}/api/v1/layers/${layerId}/features/`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error(`Failed to load layer features: ${res.status}`);
  }
  return res.json();
}

export async function fetchAssets(
  token: string,
  projectId: number,
  filters?: { assetType?: AssetType; condition?: AssetCondition },
): Promise<AssetCollection> {
  const params = new URLSearchParams({ project: String(projectId) });
  if (filters?.assetType) params.set("asset_type", filters.assetType);
  if (filters?.condition) params.set("condition", filters.condition);

  const res = await fetch(`${API_BASE}/api/v1/assets/?${params.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error(`Failed to load assets: ${res.status}`);
  }
  return res.json();
}

export interface CreateAssetInput {
  project: number;
  asset_type: AssetType;
  asset_code: string;
  name: string;
  description?: string;
  geometry: { type: string; coordinates: unknown };
  condition: AssetCondition;
  owner?: string;
}

export async function createAsset(
  token: string,
  input: CreateAssetInput,
): Promise<void> {
  const res = await fetch(`${API_BASE}/api/v1/assets/`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(JSON.stringify(body));
  }
}

export interface UpdateAssetInput {
  asset_type?: AssetType;
  asset_code?: string;
  name?: string;
  description?: string;
  condition?: AssetCondition;
  owner?: string;
}

export async function updateAsset(
  token: string,
  id: number,
  input: UpdateAssetInput,
): Promise<void> {
  const res = await fetch(`${API_BASE}/api/v1/assets/${id}/`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(JSON.stringify(body));
  }
}

export async function deleteAsset(token: string, id: number): Promise<void> {
  const res = await fetch(`${API_BASE}/api/v1/assets/${id}/`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(JSON.stringify(body));
  }
}

export interface AssetPhoto {
  id: string;
  image_url: string;
  caption: string;
  kind: string;
}

export async function fetchAssetPhotos(
  token: string,
  assetId: number,
): Promise<AssetPhoto[]> {
  const res = await fetch(`${API_BASE}/api/v1/assets/${assetId}/photos/`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error(`Failed to load photos: ${res.status}`);
  }
  return res.json();
}

export async function uploadAssetPhoto(
  token: string,
  assetId: number,
  file: File,
  caption?: string,
): Promise<AssetPhoto> {
  const form = new FormData();
  form.append("image", file);
  if (caption) form.append("caption", caption);
  const res = await fetch(`${API_BASE}/api/v1/assets/${assetId}/photos/`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(JSON.stringify(body));
  }
  return res.json();
}

export async function deleteAssetPhoto(
  token: string,
  assetId: number,
  photoId: string,
): Promise<void> {
  const res = await fetch(
    `${API_BASE}/api/v1/assets/${assetId}/photos/${photoId}/`,
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    },
  );
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(JSON.stringify(body));
  }
}
