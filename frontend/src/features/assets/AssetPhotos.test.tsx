import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useGeoOpsStore } from "../../app/store";
import * as api from "../../services/api";
import AssetPhotos from "./AssetPhotos";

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

describe("AssetPhotos", () => {
  beforeEach(() => {
    reset();
    vi.restoreAllMocks();
  });

  it("lists photos from the API", async () => {
    vi.spyOn(api, "fetchAssetPhotos").mockResolvedValue([
      { id: "p1", image_url: "http://x/p1.png", caption: "Crack", kind: "defect" },
    ]);
    render(<AssetPhotos assetId={7} onChanged={() => {}} />);
    expect(await screen.findByText("Crack")).toBeInTheDocument();
  });

  it("validates missing file before upload", async () => {
    vi.spyOn(api, "fetchAssetPhotos").mockResolvedValue([]);
    const spy = vi.spyOn(api, "uploadAssetPhoto").mockResolvedValue({
      id: "p2", image_url: "", caption: "", kind: "overview",
    });
    render(<AssetPhotos assetId={7} onChanged={() => {}} />);
    await waitFor(() => expect(api.fetchAssetPhotos).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("button", { name: "Upload" }));
    expect(await screen.findByText("Choose an image file.")).toBeInTheDocument();
    expect(spy).not.toHaveBeenCalled();
  });

  it("deletes a photo after confirm", async () => {
    vi.spyOn(api, "fetchAssetPhotos").mockResolvedValue([
      { id: "p1", image_url: "", caption: "", kind: "overview" },
    ]);
    const spy = vi.spyOn(api, "deleteAssetPhoto").mockResolvedValue(undefined);
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const onChanged = vi.fn();
    render(<AssetPhotos assetId={7} onChanged={onChanged} />);
    await waitFor(() => expect(api.fetchAssetPhotos).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("button", { name: /Delete photo/ }));
    await waitFor(() => expect(spy).toHaveBeenCalledWith("test-token", 7, "p1"));
    expect(onChanged).toHaveBeenCalledTimes(1);
  });
});
