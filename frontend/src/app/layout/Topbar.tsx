import { useEffect, useRef, useState } from "react";

import { useGeoOpsStore, type ActiveTool } from "../store";
import type { BasemapId } from "../../features/map/basemaps";
import { BASEMAP_LABELS } from "../../features/map/basemaps";

function useClickOutside(
  ref: React.RefObject<HTMLDivElement | null>,
  onOutside: () => void,
  enabled: boolean,
) {
  useEffect(() => {
    if (!enabled) return;
    function handle(evt: MouseEvent) {
      if (ref.current && !ref.current.contains(evt.target as Node)) {
        onOutside();
      }
    }
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, [ref, onOutside, enabled]);
}

function BasemapMenu() {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  const basemap = useGeoOpsStore((s) => s.basemap);
  const setBasemap = useGeoOpsStore((s) => s.setBasemap);

  useClickOutside(wrapperRef, () => setOpen(false), open);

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
                onClick={() => {
                  setBasemap(id);
                  setOpen(false);
                }}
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

const TOOL_LABELS: Record<ActiveTool, string> = {
  none: "None",
  "measure-distance": "Measure distance",
  "measure-area": "Measure area",
  "draw-point": "Draw point",
  "create-asset": "Create asset",
};

const TOOL_ORDER: ActiveTool[] = [
  "none",
  "measure-distance",
  "measure-area",
  "draw-point",
  "create-asset",
];

function ToolsMenu() {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  const activeTool = useGeoOpsStore((s) => s.activeTool);
  const setActiveTool = useGeoOpsStore((s) => s.setActiveTool);

  useClickOutside(wrapperRef, () => setOpen(false), open);

  return (
    <div className="topbar-dropdown" ref={wrapperRef}>
      <button
        type="button"
        className={`topbar-btn${activeTool !== "none" ? " is-active" : ""}`}
        onClick={() => setOpen((v) => !v)}
      >
        Tools: {TOOL_LABELS[activeTool]}
      </button>
      {open && (
        <ul className="topbar-menu" role="menu">
          {TOOL_ORDER.map((id) => (
            <li key={id} role="none">
              <button
                type="button"
                role="menuitem"
                className={`topbar-menu-item${id === activeTool ? " is-active" : ""}`}
                onClick={() => {
                  setActiveTool(id);
                  setOpen(false);
                }}
              >
                {TOOL_LABELS[id]}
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
        <ToolsMenu />
        <button type="button" className="topbar-btn" disabled>
          Analysis
        </button>
      </nav>
      <span className="topbar-spacer" />
    </header>
  );
}
