import { useState } from "react";

import { useGeoOpsStore } from "../../app/store";
import { deleteAsset, updateAsset } from "../../services/api";
import {
  ASSET_TYPE_LABELS,
  CONDITION_LABELS,
  type AssetCondition,
  type AssetType,
} from "../../types/asset";
import AssetPhotos from "../assets/AssetPhotos";

const CP_FIELD_ORDER = [
  "code",
  "name",
  "project_code",
  "elevation",
  "horizontal_accuracy",
  "vertical_accuracy",
  "description",
  "created_by_username",
  "created_at",
  "updated_at",
];

const ASSET_FIELD_ORDER = [
  "asset_code",
  "name",
  "asset_type",
  "condition",
  "owner",
  "description",
];

const FIELD_LABELS: Record<string, string> = {
  code: "Code",
  name: "Name",
  project_code: "Project",
  elevation: "Elevation (m)",
  horizontal_accuracy: "Horizontal accuracy (m)",
  vertical_accuracy: "Vertical accuracy (m)",
  description: "Description",
  created_by_username: "Created by",
  created_at: "Created",
  updated_at: "Updated",
  asset_code: "Asset code",
  asset_type: "Asset type",
  condition: "Condition",
  owner: "Owner",
};

function formatValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
    return new Date(value).toLocaleString();
  }
  if (typeof value === "number") {
    return Number.isInteger(value) ? String(value) : value.toFixed(6).replace(/\.?0+$/, "");
  }
  if (typeof value === "string" && value in ASSET_TYPE_LABELS) {
    return ASSET_TYPE_LABELS[value as AssetType];
  }
  if (typeof value === "string" && value in CONDITION_LABELS) {
    return CONDITION_LABELS[value as AssetCondition];
  }
  return String(value);
}

function isAsset(props: Record<string, unknown>): boolean {
  return "asset_code" in props;
}

export default function InspectorPanel({ onChanged }: { onChanged: () => void }) {
  const selectedFeature = useGeoOpsStore((s) => s.selectedFeature);
  const selectFeature = useGeoOpsStore((s) => s.selectFeature);
  const token = useGeoOpsStore((s) => s.token);

  const [editing, setEditing] = useState(false);
  const [assetType, setAssetType] = useState<AssetType>("road");
  const [assetCode, setAssetCode] = useState("");
  const [name, setName] = useState("");
  const [condition, setCondition] = useState<AssetCondition>("good");
  const [owner, setOwner] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!selectedFeature) {
    return (
      <aside className="panel inspector-panel">
        <div className="panel-header">Inspector</div>
        <div className="panel-body">
          <p className="panel-empty">Select a feature on the map.</p>
        </div>
      </aside>
    );
  }

  const props = selectedFeature.properties;
  const asset = isAsset(props);
  const order = asset ? ASSET_FIELD_ORDER : CP_FIELD_ORDER;

  function startEdit() {
    setAssetType((props["asset_type"] as AssetType) ?? "road");
    setAssetCode(String(props["asset_code"] ?? ""));
    setName(String(props["name"] ?? ""));
    setCondition((props["condition"] as AssetCondition) ?? "good");
    setOwner(String(props["owner"] ?? ""));
    setDescription(String(props["description"] ?? ""));
    setError(null);
    setEditing(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!token) {
      setError("Not authenticated.");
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
    setSaving(true);
    try {
      await updateAsset(token, selectedFeature.id, {
        asset_type: assetType,
        asset_code: assetCode.trim(),
        name: name.trim(),
        condition,
        owner: owner.trim() || "",
        description: description.trim(),
      });
      setEditing(false);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!token) {
      setError("Not authenticated.");
      return;
    }
    if (!window.confirm("Delete this asset")) return;
    setDeleting(true);
    setError(null);
    try {
      await deleteAsset(token, selectedFeature.id);
      selectFeature(null);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <aside className="panel inspector-panel">
      <div className="panel-header">Inspector</div>
      <div className="panel-body">
        {editing && asset ? (
          <form onSubmit={handleSave} className="import-form">
            <label>
              Asset type
              <select
                value={assetType}
                onChange={(e) => setAssetType(e.target.value as AssetType)}
              >
                {(Object.keys(ASSET_TYPE_LABELS) as AssetType[]).map((t) => (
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
                maxLength={64}
              />
            </label>
            <label>
              Name
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={200}
              />
            </label>
            <label>
              Condition
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value as AssetCondition)}
              >
                {(Object.keys(CONDITION_LABELS) as AssetCondition[]).map((c) => (
                  <option key={c} value={c}>
                    {CONDITION_LABELS[c]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Owner
              <input
                type="text"
                value={owner}
                onChange={(e) => setOwner(e.target.value)}
                maxLength={200}
              />
            </label>
            <label>
              Description
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </label>
            {error && <p className="error">{error}</p>}
            <div className="modal-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setEditing(false)}
                disabled={saving}
              >
                Cancel
              </button>
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving ? "Saving…" : "Save"}
              </button>
            </div>
          </form>
        ) : (
          <>
            <dl className="inspector-list">
              {order
                .filter((key) => key in props)
                .map((key) => (
                  <div className="inspector-row" key={key}>
                    <dt>{FIELD_LABELS[key] ?? key}</dt>
                    <dd>{formatValue(props[key])}</dd>
                  </div>
                ))}
            </dl>
            {asset && (
              <>
                {error && <p className="error">{error}</p>}
                <div className="modal-actions">
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={startEdit}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={handleDelete}
                    disabled={deleting}
                  >
                    {deleting ? "Deleting…" : "Delete"}
                  </button>
                </div>
                {!editing && (
                  <AssetPhotos assetId={selectedFeature.id} onChanged={onChanged} />
                )}
              </>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
