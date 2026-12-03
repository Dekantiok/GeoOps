import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { useGeoOpsStore } from "../../app/store";
import LayersPanel from "./LayersPanel";

function reset() {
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

describe("LayersPanel asset filters", () => {
  beforeEach(reset);

  it("updates the store when type and condition change", () => {
    render(<LayersPanel onLayerImported={() => {}} />);

    fireEvent.change(screen.getByLabelText("Filter assets by type"), {
      target: { value: "bridge" },
    });
    expect(useGeoOpsStore.getState().assetFilters.assetType).toBe("bridge");

    fireEvent.change(screen.getByLabelText("Filter assets by condition"), {
      target: { value: "poor" },
    });
    expect(useGeoOpsStore.getState().assetFilters.condition).toBe("poor");

    fireEvent.change(screen.getByLabelText("Filter assets by type"), {
      target: { value: "" },
    });
    expect(useGeoOpsStore.getState().assetFilters.assetType).toBeNull();
  });
});
