import { useState } from "react";

import LoginScreen from "../features/auth/LoginScreen";
import MapView from "../features/map/MapView";
import type { ControlPointCollection } from "../types/api";
import "./App.css";

export default function App() {
  const [token, setToken] = useState<string | null>(null);
  const [collection, setCollection] = useState<ControlPointCollection | null>(null);

  function handleAuthenticated(access: string, data: ControlPointCollection) {
    setToken(access);
    setCollection(data);
  }

  if (!token || !collection) {
    return <LoginScreen onAuthenticated={handleAuthenticated} />;
  }

  return (
    <div className="app">
      <header className="topbar">
        <span className="brand">GeoOps</span>
        <span className="meta">
          {collection.features.length} control point
          {collection.features.length === 1 ? "" : "s"}
        </span>
      </header>
      <MapView collection={collection} />
    </div>
  );
}
