import { useEffect, useRef, useState } from "react";

import { useGeoOpsStore } from "../../app/store";
import {
  deleteAssetPhoto,
  fetchAssetPhotos,
  uploadAssetPhoto,
  type AssetPhoto,
} from "../../services/api";

export default function AssetPhotos({
  assetId,
  onChanged,
}: {
  assetId: number;
  onChanged: () => void;
}) {
  const token = useGeoOpsStore((s) => s.token);
  const [photos, setPhotos] = useState<AssetPhoto[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    setError(null);
    fetchAssetPhotos(token, assetId)
      .then(setPhotos)
      .catch((err) => setError(err instanceof Error ? err.message : "Load failed."))
      .finally(() => setLoading(false));
  }, [token, assetId]);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!token) {
      setError("Not authenticated.");
      return;
    }
    const file = fileRef.current?.files?.[0];
    if (!file) {
      setError("Choose an image file.");
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const created = await uploadAssetPhoto(token, assetId, file, caption.trim() || undefined);
      setPhotos((prev) => [created, ...prev]);
      setCaption("");
      if (fileRef.current) fileRef.current.value = "";
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(photoId: string) {
    if (!token) return;
    if (!window.confirm("Delete this photo")) return;
    setError(null);
    try {
      await deleteAssetPhoto(token, assetId, photoId);
      setPhotos((prev) => prev.filter((p) => p.id !== photoId));
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  return (
    <div className="asset-photos">
      <h4>Photos ({photos.length})</h4>
      {loading && <p className="panel-empty">Loading photos…</p>}
      {photos.length > 0 && (
        <div className="photo-grid">
          {photos.map((p) => (
            <div key={p.id} className="photo-item">
              {p.image_url ? (
                <img src={p.image_url} alt={p.caption || "asset photo"} />
              ) : (
                <div className="photo-missing">No preview</div>
              )}
              {p.caption && <span className="photo-caption">{p.caption}</span>}
              <button
                type="button"
                className="btn-secondary"
                onClick={() => handleDelete(p.id)}
                aria-label={`Delete photo ${p.caption || p.id}`}
              >
                Delete
              </button>
            </div>
          ))}
        </div>
      )}
      <form onSubmit={handleUpload} className="import-form">
        <label>
          Image
          <input
            type="file"
            accept="image/*"
            ref={fileRef}
            aria-label="Photo file"
          />
        </label>
        <label>
          Caption (optional)
          <input
            type="text"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="e.g. Cracked deck"
            maxLength={200}
          />
        </label>
        {error && <p className="error">{error}</p>}
        <div className="modal-actions">
          <button type="submit" className="btn-primary" disabled={uploading}>
            {uploading ? "Uploading…" : "Upload"}
          </button>
        </div>
      </form>
    </div>
  );
}
