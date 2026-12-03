import { create } from "zustand";

import type { AssetCollection, AssetCondition, AssetType } from "../types/asset";
import type { Layer } from "../types/layer";

export type BasemapId = "osm" | "satellite" | "topo";

export type ActiveTool =
  | "none"
  | "measure-distance"
  | "measure-area"
  | "draw-point"
  | "create-asset";

export interface LayerDisplayState {
  visible: boolean;
  opacity: number;
}

export interface SelectedFeature {
  id: number;
  properties: Record<string, unknown>;
}

export interface MeasurementState {
  /** Human-readable readout, e.g. "1.234 km" or "12.5 ha". */
  readout: string | null;
}

export interface GeoOpsState {
  // Auth
  token: string | null;
  setToken: (token: string | null) => void;

  // Project scope
  projects: import("../types/project").Project[];
  setProjects: (projects: import("../types/project").Project[]) => void;

  // Imported layers for the current project
  importedLayers: Layer[];
  setImportedLayers: (layers: Layer[]) => void;

  // Assets
  assets: AssetCollection | null;
  setAssets: (assets: AssetCollection | null) => void;
  assetFilters: { assetType: AssetType | null; condition: AssetCondition | null };
  setAssetFilters: (filters: { assetType: AssetType | null; condition: AssetCondition | null }) => void;
  pendingAssetCoordinates: [number, number] | null;
  setPendingAssetCoordinates: (coords: [number, number] | null) => void;
  currentProjectId: number | null;
  currentProjectName: string | null;
  setCurrentProject: (id: number | null, name: string | null) => void;

  // Layers
  layers: Record<string, LayerDisplayState>;
  setLayerVisible: (layerId: string, visible: boolean) => void;
  setLayerOpacity: (layerId: string, opacity: number) => void;
  ensureLayer: (layerId: string, defaults?: Partial<LayerDisplayState>) => void;

  // Selection
  selectedFeature: SelectedFeature | null;
  selectFeature: (feature: SelectedFeature | null) => void;

  // Basemap
  basemap: BasemapId;
  setBasemap: (basemap: BasemapId) => void;

  // Cursor + zoom telemetry
  cursorLngLat: [number, number] | null;
  setCursorLngLat: (lngLat: [number, number] | null) => void;
  zoom: number;
  setZoom: (zoom: number) => void;

  // Active tool
  activeTool: ActiveTool;
  setActiveTool: (tool: ActiveTool) => void;

  // Measurement readout
  measurement: MeasurementState;
  setMeasurementReadout: (readout: string | null) => void;
}

export const useGeoOpsStore = create<GeoOpsState>((set) => ({
  // Auth
  token: null,
  setToken: (token) => set({ token }),

  // Project
  projects: [],
  setProjects: (projects) => set({ projects }),

  importedLayers: [],
  setImportedLayers: (importedLayers) => set({ importedLayers }),

  assets: null,
  setAssets: (assets) => set({ assets }),
  assetFilters: { assetType: null, condition: null },
  setAssetFilters: (assetFilters) => set({ assetFilters }),
  pendingAssetCoordinates: null,
  setPendingAssetCoordinates: (pendingAssetCoordinates) => set({ pendingAssetCoordinates }),
  currentProjectId: null,
  currentProjectName: null,
  setCurrentProject: (id, name) =>
    set({ currentProjectId: id, currentProjectName: name }),

  // Layers
  layers: {},
  setLayerVisible: (layerId, visible) =>
    set((state) => ({
      layers: {
        ...state.layers,
        [layerId]: {
          visible,
          opacity: state.layers[layerId]?.opacity ?? 1,
        },
      },
    })),
  setLayerOpacity: (layerId, opacity) =>
    set((state) => ({
      layers: {
        ...state.layers,
        [layerId]: {
          visible: state.layers[layerId]?.visible ?? true,
          opacity,
        },
      },
    })),
  ensureLayer: (layerId, defaults) =>
    set((state) => {
      if (state.layers[layerId]) return state;
      return {
        layers: {
          ...state.layers,
          [layerId]: {
            visible: defaults?.visible ?? true,
            opacity: defaults?.opacity ?? 1,
          },
        },
      };
    }),

  // Selection
  selectedFeature: null,
  selectFeature: (feature) => set({ selectedFeature: feature }),

  // Basemap
  basemap: "osm",
  setBasemap: (basemap) => set({ basemap }),

  // Cursor
  cursorLngLat: null,
  setCursorLngLat: (lngLat) => set({ cursorLngLat: lngLat }),
  zoom: 13,
  setZoom: (zoom) => set({ zoom }),

  // Tools
  activeTool: "none",
  setActiveTool: (tool) =>
    set((state) => {
      // Switching tools clears the measurement readout; the new tool
      // starts fresh.
      if (tool !== state.activeTool) {
        return { activeTool: tool, measurement: { readout: null } };
      }
      return { activeTool: tool };
    }),

  // Measurement
  measurement: { readout: null },
  setMeasurementReadout: (readout) => set({ measurement: { readout } }),
}));
