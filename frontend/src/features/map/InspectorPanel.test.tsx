import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { useGeoOpsStore } from "../../app/store";
import InspectorPanel from "./InspectorPanel";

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

describe("InspectorPanel", () => {
  beforeEach(reset);

  it("shows the empty state when nothing is selected", () => {
    render(<InspectorPanel />);
    expect(
      screen.getByText("Select a feature on the map."),
    ).toBeInTheDocument();
  });

  it("renders the selected feature's attributes", () => {
    useGeoOpsStore.getState().selectFeature({
      id: 42,
      properties: {
        code: "CP-001",
        name: "Aso Rock",
        project_code: "ABJ-001",
        elevation: 412,
        horizontal_accuracy: 0.02,
        description: "Reference point",
      },
    });

    render(<InspectorPanel />);

    expect(screen.getByText("CP-001")).toBeInTheDocument();
    expect(screen.getByText("Aso Rock")).toBeInTheDocument();
    expect(screen.getByText("ABJ-001")).toBeInTheDocument();
    expect(screen.getByText("412")).toBeInTheDocument();
    expect(screen.getByText("0.02")).toBeInTheDocument();
    expect(screen.getByText("Reference point")).toBeInTheDocument();
  });

  it("renders an em dash for empty values", () => {
    useGeoOpsStore.getState().selectFeature({
      id: 1,
      properties: {
        code: "CP-002",
        description: "",
        elevation: null,
      },
    });

    render(<InspectorPanel />);

    const dashes = screen.getAllByText("—");
    // Empty description and null elevation -> two em dashes.
    expect(dashes.length).toBeGreaterThanOrEqual(2);
  });
});
