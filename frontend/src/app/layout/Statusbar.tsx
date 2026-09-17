import { useGeoOpsStore } from "../store";

function formatCoord(value: number | null): string {
  if (value === null) return "—";
  return value.toFixed(6);
}

function formatZoom(zoom: number): string {
  return zoom.toFixed(2);
}

export default function Statusbar() {
  const cursorLngLat = useGeoOpsStore((s) => s.cursorLngLat);
  const zoom = useGeoOpsStore((s) => s.zoom);
  const activeTool = useGeoOpsStore((s) => s.activeTool);
  const measurementReadout = useGeoOpsStore((s) => s.measurement.readout);

  const [lng, lat] = cursorLngLat ?? [null, null];

  const showMeasurement =
    activeTool === "measure-distance" || activeTool === "measure-area";

  return (
    <footer className="statusbar">
      <span className="status-item">
        <span className="status-label">Lat</span>
        <span className="status-value">{formatCoord(lat)}</span>
      </span>
      <span className="status-item">
        <span className="status-label">Lng</span>
        <span className="status-value">{formatCoord(lng)}</span>
      </span>
      <span className="status-item">
        <span className="status-label">Zoom</span>
        <span className="status-value">{formatZoom(zoom)}</span>
      </span>
      <span className="status-item">
        <span className="status-label">CRS</span>
        <span className="status-value">EPSG:4326</span>
      </span>
      {showMeasurement && (
        <span className="status-item status-measurement">
          <span className="status-label">
            {activeTool === "measure-distance" ? "Distance" : "Area"}
          </span>
          <span className="status-value">
            {measurementReadout ?? "draw on the map"}
          </span>
        </span>
      )}
      <span className="status-spacer" />
    </footer>
  );
}
