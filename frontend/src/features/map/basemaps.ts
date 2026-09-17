import TileLayer from "ol/layer/Tile";
import OSM from "ol/source/OSM";
import XYZ from "ol/source/XYZ";

export type BasemapId = "osm" | "satellite" | "topo";

export const BASEMAP_LABELS: Record<BasemapId, string> = {
  osm: "OpenStreetMap",
  satellite: "Satellite",
  topo: "Topographic",
};

const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

const ESRI_ATTRIBUTION =
  'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community';

export function createBasemapLayer(id: BasemapId): TileLayer {
  switch (id) {
    case "satellite":
      return new TileLayer({
        source: new XYZ({
          url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
          attributions: ESRI_ATTRIBUTION,
          maxZoom: 19,
        }),
      });
    case "topo":
      return new TileLayer({
        source: new XYZ({
          url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}",
          attributions: ESRI_ATTRIBUTION,
          maxZoom: 19,
        }),
      });
    case "osm":
    default:
      return new TileLayer({
        source: new OSM({ attributions: OSM_ATTRIBUTION }),
      });
  }
}
