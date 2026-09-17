import { useEffect, useRef, useState } from "react";
import Map from "ol/Map";
import View from "ol/View";
import TileLayer from "ol/layer/Tile";
import VectorLayer from "ol/layer/Vector";
import OSM from "ol/source/OSM";
import VectorSource from "ol/source/Vector";
import Feature from "ol/Feature";
import Point from "ol/geom/Point";
import { fromLonLat } from "ol/proj";
import { Circle as CircleStyle, Fill, Stroke, Style } from "ol/style";

import { fetchControlPoints, login, type ControlPointCollection } from "./api";
import "./App.css";

const ABUJA_CENTER = fromLonLat([7.4913, 9.0579]);

function MapView({ collection }: { collection: ControlPointCollection }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<Map | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const features = collection.features.map((f) => {
      const feat = new Feature({
        geometry: new Point(fromLonLat(f.geometry.coordinates)),
        code: f.properties.code,
        name: f.properties.name,
      });
      feat.setId(f.id);
      return feat;
    });

    const vectorSource = new VectorSource({ features });
    const vectorLayer = new VectorLayer({
      source: vectorSource,
      style: new Style({
        image: new CircleStyle({
          radius: 6,
          fill: new Fill({ color: "#e63946" }),
          stroke: new Stroke({ color: "#ffffff", width: 2 }),
        }),
      }),
    });

    const map = new Map({
      target: containerRef.current,
      layers: [
        new TileLayer({ source: new OSM() }),
        vectorLayer,
      ],
      view: new View({
        center: ABUJA_CENTER,
        zoom: 13,
      }),
    });

    mapRef.current = map;
    return () => {
      map.setTarget(undefined);
      mapRef.current = null;
    };
  }, [collection]);

  return <div ref={containerRef} className="map" />;
}

export default function App() {
  const [token, setToken] = useState<string | null>(null);
  const [username, setUsername] = useState("alice");
  const [password, setPassword] = useState("alicepass1234");
  const [error, setError] = useState<string | null>(null);
  const [collection, setCollection] = useState<ControlPointCollection | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const access = await login(username, password);
      setToken(access);
      const data = await fetchControlPoints(access);
      setCollection(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }

  if (!token || !collection) {
    return (
      <div className="login-screen">
        <form className="login-form" onSubmit={handleLogin}>
          <h1>GeoOps</h1>
          <p className="subtitle">Sign in to view control points</p>
          <label>
            Username
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
            />
          </label>
          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
          </label>
          <button type="submit" disabled={loading}>
            {loading ? "Signing in..." : "Sign in"}
          </button>
          {error && <p className="error">{error}</p>}
        </form>
      </div>
    );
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
