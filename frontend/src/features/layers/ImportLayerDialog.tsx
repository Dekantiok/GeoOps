import { useRef, useState } from "react";

import { useGeoOpsStore } from "../../app/store";
import { importGeoJSON } from "../../services/api";

export default function ImportLayerDialog({
  open,
  onClose,
  onImported,
}: {
  open: boolean;
  onClose: () => void;
  onImported: () => void;
}) {
  const projects = useGeoOpsStore((s) => s.projects);
  const currentProjectId = useGeoOpsStore((s) => s.currentProjectId);
  const token = useGeoOpsStore((s) => s.token);

  const [projectId, setProjectId] = useState<number | null>(currentProjectId);
  const [name, setName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  function reset() {
    setName("");
    setFile(null);
    setError(null);
    setLoading(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!token) {
      setError("Not authenticated.");
      return;
    }
    if (!projectId) {
      setError("Select a project.");
      return;
    }
    if (!name.trim()) {
      setError("Enter a layer name.");
      return;
    }
    if (!file) {
      setError("Choose a GeoJSON file.");
      return;
    }

    setLoading(true);
    try {
      await importGeoJSON(token, projectId, name.trim(), file);
      reset();
      onImported();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed.");
    } finally {
      setLoading(false);
    }
  }

  function handleCancel() {
    reset();
    onClose();
  }

  return (
    <div className="modal-backdrop" onClick={handleCancel}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>Import GeoJSON layer</h2>
        <form onSubmit={handleSubmit} className="import-form">
          <label>
            Project
            <select
              value={projectId ?? ""}
              onChange={(e) => setProjectId(Number(e.target.value) || null)}
            >
              <option value="">Select project…</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.project_code} — {p.name}
                </option>
              ))}
            </select>
          </label>

          <label>
            Layer name
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Abuja Roads"
              maxLength={200}
            />
          </label>

          <label>
            GeoJSON file
            <input
              type="file"
              accept=".geojson,.json,application/geo+json,application/json"
              ref={fileInputRef}
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </label>

          {error && <p className="error">{error}</p>}

          <div className="modal-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={handleCancel}
              disabled={loading}
            >
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? "Importing…" : "Import"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
