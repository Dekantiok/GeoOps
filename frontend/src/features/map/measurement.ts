import { transform } from "ol/proj";

const WGS84 = "EPSG:4326";
const UTM32N = "EPSG:32632";

/**
 * Convert a list of Web Mercator coordinates (EPSG:3857) to UTM 32N
 * coordinates (EPSG:32632). UTM 32N is in meters and covers Nigeria,
 * including Abuja. Measurements in a projected CRS are meter-accurate;
 * measurements in Web Mercator are not.
 */
export function toUTM32N(coords: number[][]): number[][] {
  return coords.map(([x, y]) => {
    const wgs = transform([x, y], "EPSG:3857", WGS84);
    return transform(wgs, WGS84, UTM32N);
  });
}

/**
 * Planar length in meters of a polyline whose coordinates are in meters.
 */
export function lengthMeters(utmCoords: number[][]): number {
  let total = 0;
  for (let i = 1; i < utmCoords.length; i++) {
    const [x1, y1] = utmCoords[i - 1];
    const [x2, y2] = utmCoords[i];
    total += Math.hypot(x2 - x1, y2 - y1);
  }
  return total;
}

/**
 * Planar area in square meters of a polygon whose coordinates are in meters.
 * Uses the shoelace formula. Assumes a closed ring where the first and last
 * vertices are identical (as produced by OpenLayers).
 */
export function areaSquareMeters(utmCoords: number[][]): number {
  let sum = 0;
  for (let i = 0; i < utmCoords.length - 1; i++) {
    const [x1, y1] = utmCoords[i];
    const [x2, y2] = utmCoords[i + 1];
    sum += x1 * y2 - x2 * y1;
  }
  return Math.abs(sum) / 2;
}

export function formatDistance(meters: number): string {
  if (meters < 1000) return `${meters.toFixed(1)} m`;
  return `${(meters / 1000).toFixed(3)} km`;
}

export function formatArea(squareMeters: number): string {
  if (squareMeters < 10000) return `${squareMeters.toFixed(1)} m²`;
  if (squareMeters < 1000000) return `${(squareMeters / 10000).toFixed(3)} ha`;
  return `${(squareMeters / 1000000).toFixed(3)} km²`;
}
