import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

import CreateAssetDialog from "./CreateAssetDialog";
import { useGeoOpsStore } from "../../app/store";
import * as api from "../../services/api";

function resetStore() {
  useGeoOpsStore.setState({
    token: "test-token",
    projects: [],
    importedLayers: [],
    assets: null,
    assetFilters: { assetType: null, condition: null },
    pendingAssetCoordinates: [7.4913, 9.0579],
    currentProjectId: 1,
    currentProjectName: "Test",
    layers: {},
    selectedFeature: null,
    basemap: "osm",
    cursorLngLat: null,
    zoom: 13,
    activeTool: "create-asset",
    measurement: { readout: null },
  });
}

describe("CreateAssetDialog", () => {
  beforeEach(() => {
    resetStore();
    vi.restoreAllMocks();
  });

  it("renders nothing without pending coordinates", () => {
    useGeoOpsStore.getState().setPendingAssetCoordinates(null);
    const { container } = render(<CreateAssetDialog onCreated={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("validates required fields before calling the API", async () => {
    const spy = vi.spyOn(api, "createAsset").mockResolvedValue(undefined);
    render(<CreateAssetDialog onCreated={() => {}} />);

    fireEvent.click(screen.getByRole("button", { name: "Create" }));
    expect(await screen.findByText("Enter an asset code.")).toBeTruthy();
    expect(spy).not.toHaveBeenCalled();
  });

  it("submits a Point geometry and clears state on success", async () => {
    const spy = vi.spyOn(api, "createAsset").mockResolvedValue(undefined);
    const onCreated = vi.fn();
    render(<CreateAssetDialog onCreated={onCreated} />);

    fireEvent.change(screen.getByPlaceholderText("e.g. RD-001"), {
      target: { value: "RD-001" },
    });
    fireEvent.change(screen.getByPlaceholderText("e.g. Aminu Kano Way segment"), {
      target: { value: "Test Road" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create" }));

    await waitFor(() => expect(spy).toHaveBeenCalledTimes(1));
    expect(spy).toHaveBeenCalledWith("test-token", {
      project: 1,
      asset_type: "road",
      asset_code: "RD-001",
      name: "Test Road",
      description: undefined,
      geometry: { type: "Point", coordinates: [7.4913, 9.0579] },
      condition: "good",
      owner: undefined,
    });
    expect(onCreated).toHaveBeenCalledTimes(1);
    expect(useGeoOpsStore.getState().pendingAssetCoordinates).toBeNull();
    expect(useGeoOpsStore.getState().activeTool).toBe("none");
  });

  it("cancel clears pending coordinates", () => {
    render(<CreateAssetDialog onCreated={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(useGeoOpsStore.getState().pendingAssetCoordinates).toBeNull();
  });
});
