import { beforeEach, describe, expect, it } from "vitest";

import { useGeoOpsStore } from "./store";

function resetStore() {
  useGeoOpsStore.setState({
    token: null,
    projects: [],
    importedLayers: [],
    assets: null,
    assetFilters: { assetType: null, condition: null },
    pendingAssetCoordinates: null,
    currentProjectId: null,
    currentProjectName: null,
    layers: {},
    selectedFeature: null,
    basemap: "osm",
    cursorLngLat: null,
    zoom: 13,
    activeTool: "none",
    measurement: { readout: null },
  });
}

describe("store", () => {
  beforeEach(resetStore);

  it("sets and clears the token", () => {
    useGeoOpsStore.getState().setToken("abc");
    expect(useGeoOpsStore.getState().token).toBe("abc");
    useGeoOpsStore.getState().setToken(null);
    expect(useGeoOpsStore.getState().token).toBeNull();
  });

  it("ensureLayer seeds defaults once and is idempotent", () => {
    const { ensureLayer } = useGeoOpsStore.getState();
    ensureLayer("test", { visible: false, opacity: 0.5 });
    expect(useGeoOpsStore.getState().layers["test"]).toEqual({
      visible: false,
      opacity: 0.5,
    });

    ensureLayer("test", { visible: true, opacity: 1 });
    // Second call does not override.
    expect(useGeoOpsStore.getState().layers["test"]).toEqual({
      visible: false,
      opacity: 0.5,
    });
  });

  it("setLayerVisible preserves opacity", () => {
    const s = useGeoOpsStore.getState();
    s.ensureLayer("test", { visible: true, opacity: 0.7 });
    s.setLayerVisible("test", false);
    expect(useGeoOpsStore.getState().layers["test"]).toEqual({
      visible: false,
      opacity: 0.7,
    });
  });

  it("setLayerOpacity preserves visibility", () => {
    const s = useGeoOpsStore.getState();
    s.ensureLayer("test", { visible: false, opacity: 1 });
    s.setLayerOpacity("test", 0.3);
    expect(useGeoOpsStore.getState().layers["test"]).toEqual({
      visible: false,
      opacity: 0.3,
    });
  });

  it("switching tools clears the measurement readout", () => {
    const s = useGeoOpsStore.getState();
    s.setActiveTool("measure-distance");
    s.setMeasurementReadout("1.234 km");
    expect(useGeoOpsStore.getState().measurement.readout).toBe("1.234 km");

    s.setActiveTool("draw-point");
    expect(useGeoOpsStore.getState().measurement.readout).toBeNull();
    expect(useGeoOpsStore.getState().activeTool).toBe("draw-point");
  });

  it("setting the same tool does not clear the readout", () => {
    const s = useGeoOpsStore.getState();
    s.setActiveTool("measure-distance");
    s.setMeasurementReadout("1.234 km");
    s.setActiveTool("measure-distance");
    expect(useGeoOpsStore.getState().measurement.readout).toBe("1.234 km");
  });

  it("clears selection when passed null", () => {
    const s = useGeoOpsStore.getState();
    s.selectFeature({ id: 1, properties: { code: "CP-001" } });
    expect(useGeoOpsStore.getState().selectedFeature?.id).toBe(1);
    s.selectFeature(null);
    expect(useGeoOpsStore.getState().selectedFeature).toBeNull();
  });
});
