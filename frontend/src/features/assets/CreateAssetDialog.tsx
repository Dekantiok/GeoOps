import { useState } from "react";

import { useGeoOpsStore } from "../../app/store";
import { createAsset } from "../../services/api";
import {
  ASSET_TYPE_LABELS,
  CONDITION_LABELS,
  type AssetCondition,
  type AssetType,
} from "../../types/asset";

const ASSET_TYPES = Object.keys(ASSET_TYPE_LABELS) as AssetType[];
const CONDITIONS = Object.keys(CONDITION_LABELS) as AssetCondition[];

export default function CreateAssetDialog({
  onCreated,
}: {
  onCreated: () => void;
}) {
  const token = useGeoOpsStore((s) => s.token);
  const currentProjectId = useGeoOpsStore((s) => s.currentProjectId);
  const pending = useGeoOpsStore((s) => s.pendingAssetCoordinates);
  const setPending = useGeoOpsStore((s) => s.setPendingAssetCoordinates);
  const setActiveTool = useGeoOpsStore((s) => s.setActiveTool);

  const [assetType, setAssetType] = useState<AssetType>("road");
  const [assetCode, setAssetCode] = useState("");
  const [name, setName] = useState("");
  const [condition, setCondition] = useState<AssetCondition>("good");
  const [owner, setOwner] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!pending) return null;

  function handleCancel() {
    setError(null);
    setLoading(false);
    setPending(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!token) {
      setError("Not authenticated.");
      return;
    }
    if (!currentProjectId) {
      setError("Select a project first.");
      return;
    }
    if (!assetCode.trim()) {
      setError("Enter an asset code.");
      return;
    }
    if (!name.trim()) {
      setError("Enter an asset name.");
      return;
    }

    setLoading(true);
    try {
      await createAsset(token, {
        project: currentProjectId,
        asset_type: assetType,
        asset_code: assetCode.trim(),
        name: name.trim(),
        description: description.trim() || undefined,
        geometry: { type: "Point", coordinates: [pending[0], pending[1]] },
        condition,
        owner: owner.trim() || undefined,
      });
      setPending(null);
      setActiveTool("none");
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Creation failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={handleCancel}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>Create asset</h2>
        <p className="modal-coords">
          {pending[1].toFixed(6)}, {pending[0].toFixed(6)}
        </p>
        <form onSubmit={handleSubmit} className="import-form">
          <label>
            Asset type
            <select
              value={assetType}
              onChange={(e) => setAssetType(e.target.value as AssetType)}
            >
              {ASSET_TYPES.map((t) => (
                <option key={t} value={t}>
                  {ASSET_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </label>

          <label>
            Asset code
            <input
              type="text"
              value={assetCode}
              onChange={(e) => setAssetCode(e.target.value)}
              placeholder="e.g. RD-001"
              maxLength={64}
            />
          </label>

          <label>
            Name
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Aminu Kano Way segment"
              maxLength={200}
            />
          </label>

          <label>
            Condition
            <select
              value={condition}
              onChange={(e) => setCondition(e.target.value as AssetCondition)}
            >
              {CONDITIONS.map((c) => (
                <option key={c} value={c}>
                  {CONDITION_LABELS[c]}
                </option>
              ))}
            </select>
          </label>

          <label>
            Owner (optional)
            <input
              type="text"
              value={owner}
              onChange={(e) => setOwner(e.target.value)}
              placeholder="e.g. AMMC"
              maxLength={200}
            />
          </label>

          <label>
            Description (optional)
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional notes"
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
              {loading ? "Creating…" : "Create"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
