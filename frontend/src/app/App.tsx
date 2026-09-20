import { useCallback, useEffect, useState } from "react";

import LoginScreen from "../features/auth/LoginScreen";
import LayersPanel from "../features/layers/LayersPanel";
import InspectorPanel from "../features/map/InspectorPanel";
import MapView from "../features/map/MapView";
import { fetchControlPoints, fetchLayers } from "../services/api";
import type { ControlPointCollection } from "../types/api";
import Topbar from "./layout/Topbar";
import Statusbar from "./layout/Statusbar";
import { useGeoOpsStore } from "./store";
import "./App.css";

export default function App() {
  const token = useGeoOpsStore((s) => s.token);
  const currentProjectId = useGeoOpsStore((s) => s.currentProjectId);
  const currentProjectName = useGeoOpsStore((s) => s.currentProjectName);
  const setImportedLayers = useGeoOpsStore((s) => s.setImportedLayers);

  const [collection, setCollection] = useState<ControlPointCollection | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(() => {
    if (!token || !currentProjectId) return;
    setLoading(true);
    setError(null);
    Promise.all([
      fetchControlPoints(token),
      fetchLayers(token, currentProjectId),
    ])
      .then(([points, layers]) => {
        setCollection(points);
        setImportedLayers(layers);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Unknown error");
      })
      .finally(() => {
        setLoading(false);
      });
  }, [token, currentProjectId, setImportedLayers]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  if (!token) {
    return <LoginScreen />;
  }

  return (
    <div className="app-shell">
      <Topbar />
      <LayersPanel onLayerImported={loadAll} />
      <main className="map-region">
        {collection && <MapView collection={collection} />}
        {!collection && !error && (
          <div className="map-placeholder">{loading ? "Loading map..." : "No data."}</div>
        )}
        {error && <div className="map-placeholder error">{error}</div>}
      </main>
      <InspectorPanel />
      <Statusbar />
      {currentProjectName && (
        <div className="project-indicator" title="Current project">
          {currentProjectName}
        </div>
      )}
    </div>
  );
}
