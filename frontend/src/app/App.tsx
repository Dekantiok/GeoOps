import { useState } from "react";

import LoginScreen from "../features/auth/LoginScreen";
import LayersPanel from "../features/layers/LayersPanel";
import InspectorPanel from "../features/map/InspectorPanel";
import MapView from "../features/map/MapView";
import type { ControlPointCollection } from "../types/api";
import Topbar from "./layout/Topbar";
import Statusbar from "./layout/Statusbar";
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
    <div className="app-shell">
      <Topbar />
      <LayersPanel />
      <main className="map-region">
        <MapView collection={collection} />
      </main>
      <InspectorPanel />
      <Statusbar />
    </div>
  );
}
