export default function Statusbar() {
  return (
    <footer className="statusbar">
      <span className="status-item">
        <span className="status-label">Coords</span>
        <span className="status-value">—</span>
      </span>
      <span className="status-item">
        <span className="status-label">Zoom</span>
        <span className="status-value">—</span>
      </span>
      <span className="status-item">
        <span className="status-label">CRS</span>
        <span className="status-value">EPSG:3857</span>
      </span>
      <span className="status-spacer" />
    </footer>
  );
}
