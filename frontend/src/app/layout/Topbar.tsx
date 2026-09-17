import { useEffect, useRef, useState } from "react";

import { useGeoOpsStore } from "../store";
import type { BasemapId } from "../../features/map/basemaps";
import { BASEMAP_LABELS } from "../../features/map/basemaps";

function BasemapMenu() {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  const basemap = useGeoOpsStore((s) => s.basemap);
  const setBasemap = useGeoOpsStore((s) => s.setBasemap);

  useEffect(() => {
    if (!open) return;
    function handleClickOutside(evt: MouseEvent) {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(evt.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  function choose(id: BasemapId) {
    setBasemap(id);
    setOpen(false);
  }

  return (
    <div className="topbar-dropdown" ref={wrapperRef}>
      <button
        type="button"
        className="topbar-btn"
        onClick={() => setOpen((v) => !v)}
      >
        Basemap: {BASEMAP_LABELS[basemap]}
      </button>
      {open && (
        <ul className="topbar-menu" role="menu">
          {(Object.keys(BASEMAP_LABELS) as BasemapId[]).map((id) => (
            <li key={id} role="none">
              <button
                type="button"
                role="menuitem"
                className={`topbar-menu-item${id === basemap ? " is-active" : ""}`}
                onClick={() => choose(id)}
              >
                {BASEMAP_LABELS[id]}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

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
        <BasemapMenu />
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
