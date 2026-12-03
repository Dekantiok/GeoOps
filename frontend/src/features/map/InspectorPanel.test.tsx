import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useGeoOpsStore } from "../../app/store";
import * as api from "../../services/api";
import InspectorPanel from "./InspectorPanel";

function reset() {
  useGeoOpsStore.setState({
    token: "test-token",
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
  beforeEach(() => {
    reset();
    vi.restoreAllMocks();
  });

  it("shows the empty state when nothing is selected", () => {
    render(<InspectorPanel onChanged={() => {}} />);
    expect(
      screen.getByText("Select a feature on the map."),
    ).toBeInTheDocument();
  });

  it("renders the selected control point attributes", () => {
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

    render(<InspectorPanel onChanged={() => {}} />);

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

    render(<InspectorPanel onChanged={() => {}} />);

    const dashes = screen.getAllByText("—");
    expect(dashes.length).toBeGreaterThanOrEqual(2);
  });

  it("renders asset attributes with edit and delete actions", () => {
    useGeoOpsStore.getState().selectFeature({
      id: 7,
      properties: {
        asset_code: "RD-001",
        name: "Test Road",
        asset_type: "road",
        condition: "poor",
        owner: "AMMC",
        description: "Paved",
      },
    });

    render(<InspectorPanel onChanged={() => {}} />);

    expect(screen.getByText("RD-001")).toBeInTheDocument();
    expect(screen.getByText("Test Road")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete" })).toBeInTheDocument();
  });

  it("saves asset edits through the API", async () => {
    const spy = vi.spyOn(api, "updateAsset").mockResolvedValue(undefined);
    const onChanged = vi.fn();
    useGeoOpsStore.getState().selectFeature({
      id: 7,
      properties: {
        asset_code: "RD-001",
        name: "Test Road",
        asset_type: "road",
        condition: "poor",
        owner: "AMMC",
        description: "Paved",
      },
    });

    render(<InspectorPanel onChanged={onChanged} />);
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(spy).toHaveBeenCalledTimes(1));
    expect(spy).toHaveBeenCalledWith("test-token", 7, expect.objectContaining({
      asset_code: "RD-001",
      name: "Test Road",
    }));
    expect(onChanged).toHaveBeenCalledTimes(1);
  });

  it("deletes the asset after confirm", async () => {
    const spy = vi.spyOn(api, "deleteAsset").mockResolvedValue(undefined);
    const onChanged = vi.fn();
    vi.spyOn(window, "confirm").mockReturnValue(true);
    useGeoOpsStore.getState().selectFeature({
      id: 7,
      properties: { asset_code: "RD-001", name: "Test Road" },
    });

    render(<InspectorPanel onChanged={onChanged} />);
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(spy).toHaveBeenCalledWith("test-token", 7));
    expect(useGeoOpsStore.getState().selectedFeature).toBeNull();
    expect(onChanged).toHaveBeenCalledTimes(1);
  });
});
