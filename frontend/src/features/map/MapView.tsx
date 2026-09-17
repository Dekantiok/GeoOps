import { useEffect, useRef } from "react";
import Map from "ol/Map";
import View from "ol/View";
import TileLayer from "ol/layer/Tile";
import VectorLayer from "ol/layer/Vector";
import OSM from "ol/source/OSM";
import VectorSource from "ol/source/Vector";
import Feature from "ol/Feature";
import Point from "ol/geom/Point";
import { fromLonLat, toLonLat } from "ol/proj";
import { Circle as CircleStyle, Fill, Stroke, Style } from "ol/style";

import { useGeoOpsStore } from "../../app/store";
import type { ControlPointCollection } from "../../types/api";

const ABUJA_CENTER = fromLonLat([7.4913, 9.0579]);

const POINT_STYLE = new Style({
  image: new CircleStyle({
    radius: 6,
    fill: new Fill({ color: "#e63946" }),
    stroke: new Stroke({ color: "#ffffff", width: 2 }),
  }),
});

export default function MapView({
  collection,
}: {
  collection: ControlPointCollection;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<Map | null>(null);
  const sourceRef = useRef<VectorSource | null>(null);

  const setCursorLngLat = useGeoOpsStore((s) => s.setCursorLngLat);
  const setZoom = useGeoOpsStore((s) => s.setZoom);

  useEffect(() => {
    if (!containerRef.current) return;

    const source = new VectorSource();
    sourceRef.current = source;

    const vectorLayer = new VectorLayer({
      source,
      style: POINT_STYLE,
    });

    const view = new View({ center: ABUJA_CENTER, zoom: 13 });

    const map = new Map({
      target: containerRef.current,
      layers: [new TileLayer({ source: new OSM() }), vectorLayer],
      view,
    });

    mapRef.current = map;

    // Cursor telemetry: write lng/lat into the store on every mouse move.
    map.on("pointermove", (evt) => {
      if (evt.dragging) return;
      const [lng, lat] = toLonLat(evt.coordinate);
      setCursorLngLat([lng, lat]);
    });

    // Cursor leaves map: clear the coordinate.
    const clearCursor = () => setCursorLngLat(null);
    const viewport = map.getViewport();
    viewport.addEventListener("mouseleave", clearCursor);

    // Zoom telemetry: read the view zoom and push into the store.
    const reportZoom = () => {
      const z = view.getZoom();
      if (z !== undefined) setZoom(z);
    };
    view.on("change:resolution", reportZoom);
    reportZoom();

    return () => {
      viewport.removeEventListener("mouseleave", clearCursor);
      map.setTarget(undefined);
      mapRef.current = null;
      sourceRef.current = null;
    };
  }, [setCursorLngLat, setZoom]);

  useEffect(() => {
    const source = sourceRef.current;
    if (!source) return;

    source.clear();
    const features = collection.features.map((f) => {
      const feat = new Feature({
        geometry: new Point(fromLonLat(f.geometry.coordinates)),
        code: f.properties.code,
        name: f.properties.name,
      });
      feat.setId(f.id);
      return feat;
    });
    source.addFeatures(features);
  }, [collection]);

  return <div ref={containerRef} className="map" />;
}
