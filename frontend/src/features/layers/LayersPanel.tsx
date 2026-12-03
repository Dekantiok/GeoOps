import { useEffect, useState } from "react";

import { useGeoOpsStore } from "../../app/store";
import {
  ASSET_TYPE_LABELS,
  CONDITION_LABELS,
  type AssetCondition,
  type AssetType,
} from "../../types/asset";
import ImportLayerDialog from "./ImportLayerDialog";
import { LAYER_IDS, layerKey } from "./types";

export default function LayersPanel({
  onLayerImported,
}: {
  onLayerImported: () => void;
}) {
  const controlPoints = useGeoOpsStore((s) => s.layers[LAYER_IDS.CONTROL_POINTS]);
  const importedLayers = useGeoOpsStore((s) => s.importedLayers);
  const assetsState = useGeoOpsStore((s) => s.layers[LAYER_IDS.ASSETS]);
  const assets = useGeoOpsStore((s) => s.assets);
  const ensureLayer = useGeoOpsStore((s) => s.ensureLayer);
  const setLayerVisible = useGeoOpsStore((s) => s.setLayerVisible);
  const setLayerOpacity = useGeoOpsStore((s) => s.setLayerOpacity);

  const [dialogOpen, setDialogOpen] = useState(false);

  useEffect(() => {
    ensureLayer(LAYER_IDS.CONTROL_POINTS, { visible: true, opacity: 1 });
    ensureLayer(LAYER_IDS.ASSETS, { visible: true, opacity: 1 });
  }, [ensureLayer]);

  const assetsVisible = assetsState?.visible ?? true;
  const assetsOpacity = assetsState?.opacity ?? 1;
  const assetCount = assets?.features.length ?? 0;
  const assetFilters = useGeoOpsStore((s) => s.assetFilters);
  const setAssetFilters = useGeoOpsStore((s) => s.setAssetFilters);

  const cpVisible = controlPoints?.visible ?? true;
  const cpOpacity = controlPoints?.opacity ?? 1;

  return (
    <aside className="panel layers-panel">
      <div className="panel-header">
        <span>Layers</span>
        <button
          type="button"
          className="panel-header-action"
          onClick={() => setDialogOpen(true)}
          title="Import a GeoJSON layer"
        >
          + Import
        </button>
      </div>
      <div className="panel-body">
        {/* Control points — pseudo-layer driven by the map component */}
        <div className="layer-block">
          <div className="layer-row">
            <label className="layer-label">
              <input
                type="checkbox"
                checked={cpVisible}
                onChange={(e) =>
                  setLayerVisible(LAYER_IDS.CONTROL_POINTS, e.target.checked)
                }
              />
              <span className="layer-name">Control Points</span>
              <span className="layer-count">{importedLayers.length ? "" : ""}</span>
            </label>
          </div>
          <div className="layer-opacity">
            <span className="layer-opacity-label">Opacity</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={cpOpacity}
              onChange={(e) =>
                setLayerOpacity(LAYER_IDS.CONTROL_POINTS, Number(e.target.value))
              }
              aria-label="Control Points opacity"
            />
            <span className="layer-opacity-value">
              {Math.round(cpOpacity * 100)}%
            </span>
          </div>
        </div>

        {/* Assets */}
        <div className="layer-block">
          <div className="layer-row">
            <label className="layer-label">
              <input
                type="checkbox"
                checked={assetsVisible}
                onChange={(e) =>
                  setLayerVisible(LAYER_IDS.ASSETS, e.target.checked)
                }
              />
              <span className="layer-name">Assets</span>
              <span className="layer-count">{assetCount}</span>
            </label>
          </div>
          <div className="layer-opacity">
            <span className="layer-opacity-label">Opacity</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={assetsOpacity}
              onChange={(e) =>
                setLayerOpacity(LAYER_IDS.ASSETS, Number(e.target.value))
              }
              aria-label="Assets opacity"
            />
            <span className="layer-opacity-value">
              {Math.round(assetsOpacity * 100)}%
            </span>
          </div>
          <div className="layer-filters">
            <label className="layer-filter">
              <span>Type</span>
              <select
                value={assetFilters.assetType ?? ""}
                onChange={(e) =>
                  setAssetFilters({
                    ...assetFilters,
                    assetType: (e.target.value || null) as AssetType | null,
                  })
                }
                aria-label="Filter assets by type"
              >
                <option value="">All</option>
                {(Object.keys(ASSET_TYPE_LABELS) as AssetType[]).map((t) => (
                  <option key={t} value={t}>
                    {ASSET_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
            </label>
            <label className="layer-filter">
              <span>Condition</span>
              <select
                value={assetFilters.condition ?? ""}
                onChange={(e) =>
                  setAssetFilters({
                    ...assetFilters,
                    condition: (e.target.value || null) as AssetCondition | null,
                  })
                }
                aria-label="Filter assets by condition"
              >
                <option value="">All</option>
                {(Object.keys(CONDITION_LABELS) as AssetCondition[]).map((c) => (
                  <option key={c} value={c}>
                    {CONDITION_LABELS[c]}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {/* Imported layers from the API */}
        {importedLayers.length === 0 && (
          <p className="panel-empty">No imported layers yet.</p>
        )}
        {importedLayers.map((layer) => (
          <ImportedLayerRow
            key={layer.id}
            id={layer.id}
            name={layer.name}
            featureCount={layer.feature_count}
          />
        ))}
      </div>

      <ImportLayerDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onImported={onLayerImported}
      />
    </aside>
  );
}

function ImportedLayerRow({
  id,
  name,
  featureCount,
}: {
  id: number;
  name: string;
  featureCount: number;
}) {
  const key = layerKey(id);
  const state = useGeoOpsStore((s) => s.layers[key]);
  const ensureLayer = useGeoOpsStore((s) => s.ensureLayer);
  const setLayerVisible = useGeoOpsStore((s) => s.setLayerVisible);
  const setLayerOpacity = useGeoOpsStore((s) => s.setLayerOpacity);

  useEffect(() => {
    ensureLayer(key, { visible: true, opacity: 1 });
  }, [ensureLayer, key]);

  const visible = state?.visible ?? true;
  const opacity = state?.opacity ?? 1;

  return (
    <div className="layer-block">
      <div className="layer-row">
        <label className="layer-label">
          <input
            type="checkbox"
            checked={visible}
            onChange={(e) => setLayerVisible(key, e.target.checked)}
          />
          <span className="layer-name">{name}</span>
          <span className="layer-count">{featureCount}</span>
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
          onChange={(e) => setLayerOpacity(key, Number(e.target.value))}
          aria-label={`${name} opacity`}
        />
        <span className="layer-opacity-value">
          {Math.round(opacity * 100)}%
        </span>
      </div>
    </div>
  );
}
