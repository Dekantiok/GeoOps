import { useEffect } from "react";

import { useGeoOpsStore } from "../../app/store";
import { LAYER_IDS } from "./types";

export default function LayersPanel() {
  const layer = useGeoOpsStore((s) => s.layers[LAYER_IDS.CONTROL_POINTS]);
  const ensureLayer = useGeoOpsStore((s) => s.ensureLayer);
  const setLayerVisible = useGeoOpsStore((s) => s.setLayerVisible);
  const setLayerOpacity = useGeoOpsStore((s) => s.setLayerOpacity);

  useEffect(() => {
    ensureLayer(LAYER_IDS.CONTROL_POINTS, { visible: true, opacity: 1 });
  }, [ensureLayer]);

  const visible = layer?.visible ?? true;
  const opacity = layer?.opacity ?? 1;

  return (
    <aside className="panel layers-panel">
      <div className="panel-header">Layers</div>
      <div className="panel-body">
        <div className="layer-row">
          <label className="layer-label">
            <input
              type="checkbox"
              checked={visible}
              onChange={(e) =>
                setLayerVisible(LAYER_IDS.CONTROL_POINTS, e.target.checked)
              }
            />
            <span className="layer-name">Control Points</span>
          </label>
        </div>
        <div className="layer-opacity">
          <span className="layer-opacity-label">Opacity</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={opacity}
            onChange={(e) =>
              setLayerOpacity(LAYER_IDS.CONTROL_POINTS, Number(e.target.value))
            }
            aria-label="Control Points opacity"
          />
          <span className="layer-opacity-value">
            {Math.round(opacity * 100)}%
          </span>
        </div>
      </div>
    </aside>
  );
}
