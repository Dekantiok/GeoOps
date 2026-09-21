import { Circle as CircleStyle, Fill, Stroke, Style } from "ol/style";

export const BASE_POINT_STYLE = new Style({
  image: new CircleStyle({
    radius: 6,
    fill: new Fill({ color: "#e63946" }),
    stroke: new Stroke({ color: "#ffffff", width: 2 }),
  }),
});

export const SELECTED_POINT_STYLE = new Style({
  image: new CircleStyle({
    radius: 9,
    fill: new Fill({ color: "#2563eb" }),
    stroke: new Stroke({ color: "#ffffff", width: 3 }),
  }),
});

export const SKETCH_POINT_STYLE = new Style({
  image: new CircleStyle({
    radius: 6,
    fill: new Fill({ color: "#16a34a" }),
    stroke: new Stroke({ color: "#ffffff", width: 2 }),
  }),
});

// Palette for imported layers. Distinct hues so overlapping layers remain
// readable.
const IMPORTED_PALETTE = [
  "#2563eb", // blue
  "#16a34a", // green
  "#ea580c", // orange
  "#9333ea", // purple
  "#0891b2", // cyan
  "#dc2626", // red
  "#ca8a04", // amber
  "#4f46e5", // indigo
];

export function importedLayerColor(layerId: number): string {
  return IMPORTED_PALETTE[layerId % IMPORTED_PALETTE.length];
}

/**
 * Style function for an imported layer. Picks the right shape per geometry
 * type: circles for points, lines for LineStrings, filled outlines for
 * Polygons.
 */
export function importedLayerStyle(layerId: number): (feature: any) => Style {
  const color = importedLayerColor(layerId);
  return (feature) => {
    const geom = feature.getGeometry();
    const type = geom?.getType() ?? "Point";

    if (type === "Point" || type === "MultiPoint") {
      return new Style({
        image: new CircleStyle({
          radius: 5,
          fill: new Fill({ color }),
          stroke: new Stroke({ color: "#ffffff", width: 2 }),
        }),
      });
    }

    if (type === "LineString" || type === "MultiLineString") {
      return new Style({
        stroke: new Stroke({ color, width: 2 }),
      });
    }

    // Polygon or MultiPolygon
    return new Style({
      stroke: new Stroke({ color, width: 2 }),
      fill: new Fill({ color: color + "33" }), // add alpha
    });
  };
}

// Condition-based colors for assets, from CONDITION_COLORS.
export function assetStyle(condition: string): (feature: any) => Style {
  const colors: Record<string, string> = {
    excellent: "#16a34a",
    good: "#65a30d",
    fair: "#ca8a04",
    poor: "#ea580c",
    critical: "#dc2626",
  };
  const color = colors[condition] ?? "#64748b";

  return (feature) => {
    const geom = feature.getGeometry();
    const type = geom?.getType() ?? "Point";

    if (type === "Point" || type === "MultiPoint") {
      return new Style({
        image: new CircleStyle({
          radius: 6,
          fill: new Fill({ color }),
          stroke: new Stroke({ color: "#ffffff", width: 2 }),
        }),
      });
    }

    if (type === "LineString" || type === "MultiLineString") {
      return new Style({
        stroke: new Stroke({ color, width: 3 }),
      });
    }

    return new Style({
      stroke: new Stroke({ color, width: 2 }),
      fill: new Fill({ color: color + "33" }),
    });
  };
}
