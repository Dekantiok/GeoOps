export default function Topbar() {
  return (
    <header className="topbar">
      <span className="brand">GeoOps</span>
      <nav className="topbar-nav">
        <button type="button" className="topbar-btn" disabled>
          Search
        </button>
        <button type="button" className="topbar-btn" disabled>
          Project
        </button>
        <button type="button" className="topbar-btn" disabled>
          Basemap
        </button>
        <button type="button" className="topbar-btn" disabled>
          Tools
        </button>
        <button type="button" className="topbar-btn" disabled>
          Analysis
        </button>
      </nav>
      <span className="topbar-spacer" />
    </header>
  );
}
