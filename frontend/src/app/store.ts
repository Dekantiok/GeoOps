import { create } from "zustand";

export type BasemapId = "osm" | "satellite" | "topo";

export type ActiveTool = "none" | "measure-distance" | "measure-area" | "draw-point";

export interface LayerDisplayState {
  visible: boolean;
  opacity: number;
}

export interface SelectedFeature {
  id: number;
  properties: Record<string, unknown>;
}

export interface GeoOpsState {
  // Auth
  token: string | null;
  setToken: (token: string | null) => void;

  // Project scope (map is bound to one project at a time)
  currentProjectId: number | null;
  currentProjectName: string | null;
  setCurrentProject: (id: number | null, name: string | null) => void;

  // Layer display state keyed by layer id (e.g. "control-points")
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
}

export const useGeoOpsStore = create<GeoOpsState>((set) => ({
  // Auth
  token: null,
  setToken: (token) => set({ token }),

  // Project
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
  setActiveTool: (tool) => set({ activeTool: tool }),
}));
