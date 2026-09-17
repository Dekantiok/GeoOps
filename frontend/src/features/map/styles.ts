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
