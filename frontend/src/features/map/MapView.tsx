import { useEffect, useRef } from "react";
import Map from "ol/Map";
import View from "ol/View";
import TileLayer from "ol/layer/Tile";
import VectorLayer from "ol/layer/Vector";
import VectorSource from "ol/source/Vector";
import Feature from "ol/Feature";
import Point from "ol/geom/Point";
import { fromLonLat, toLonLat } from "ol/proj";
import type { FeatureLike } from "ol/Feature";

import { useGeoOpsStore } from "../../app/store";
import { LAYER_IDS } from "../layers/types";
import type { ControlPointCollection } from "../../types/api";
import { createBasemapLayer } from "./basemaps";
import { BASE_POINT_STYLE, SELECTED_POINT_STYLE } from "./styles";

const ABUJA_CENTER = fromLonLat([7.4913, 9.0579]);

export default function MapView({
  collection,
}: {
  collection: ControlPointCollection;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<Map | null>(null);
  const sourceRef = useRef<VectorSource | null>(null);
  const vectorLayerRef = useRef<VectorLayer<VectorSource> | null>(null);
  const basemapLayerRef = useRef<TileLayer | null>(null);

  const setCursorLngLat = useGeoOpsStore((s) => s.setCursorLngLat);
  const setZoom = useGeoOpsStore((s) => s.setZoom);
  const controlPointsLayer = useGeoOpsStore(
    (s) => s.layers[LAYER_IDS.CONTROL_POINTS],
  );
  const basemap = useGeoOpsStore((s) => s.basemap);
  const selectedFeature = useGeoOpsStore((s) => s.selectedFeature);
  const selectFeature = useGeoOpsStore((s) => s.selectFeature);

  useEffect(() => {
    if (!containerRef.current) return;

    const source = new VectorSource();
    sourceRef.current = source;

    const vectorLayer = new VectorLayer({
      source,
      style: (feature: FeatureLike) => {
        const selectedId = useGeoOpsStore.getState().selectedFeature?.id ?? null;
        return feature.getId() === selectedId
          ? SELECTED_POINT_STYLE
          : BASE_POINT_STYLE;
      },
    });
    vectorLayerRef.current = vectorLayer;

    const initialBasemap = createBasemapLayer(
      useGeoOpsStore.getState().basemap,
    );
    basemapLayerRef.current = initialBasemap;

    const view = new View({ center: ABUJA_CENTER, zoom: 13 });

    const map = new Map({
      target: containerRef.current,
      layers: [initialBasemap, vectorLayer],
      view,
    });

    mapRef.current = map;

    map.on("pointermove", (evt) => {
      if (evt.dragging) return;
      const [lng, lat] = toLonLat(evt.coordinate);
      setCursorLngLat([lng, lat]);
    });

    const clearCursor = () => setCursorLngLat(null);
    const viewport = map.getViewport();
    viewport.addEventListener("mouseleave", clearCursor);

    const reportZoom = () => {
      const z = view.getZoom();
      if (z !== undefined) setZoom(z);
    };
    view.on("change:resolution", reportZoom);
    reportZoom();

    // Feature selection on click.
    map.on("singleclick", (evt) => {
      let hit: FeatureLike | null = null;
      map.forEachFeatureAtPixel(evt.pixel, (feature) => {
        hit = feature;
        return true;
      });
      if (hit) {
        const f = hit as FeatureLike;
        const id = f.getId();
        if (typeof id === "number") {
          selectFeature({
            id,
            properties: (f.getProperties() ?? {}) as Record<string, unknown>,
          });
        }
      } else {
        selectFeature(null);
      }
    });

    return () => {
      viewport.removeEventListener("mouseleave", clearCursor);
      map.setTarget(undefined);
      mapRef.current = null;
      sourceRef.current = null;
      vectorLayerRef.current = null;
      basemapLayerRef.current = null;
    };
  }, [setCursorLngLat, setZoom, selectFeature]);

  // Populate features when the collection changes.
  useEffect(() => {
    const source = sourceRef.current;
    if (!source) return;

    source.clear();
    const features = collection.features.map((f) => {
      const feat = new Feature({
        geometry: new Point(fromLonLat(f.geometry.coordinates)),
        code: f.properties.code,
        name: f.properties.name,
        elevation: f.properties.elevation,
        horizontal_accuracy: f.properties.horizontal_accuracy,
        vertical_accuracy: f.properties.vertical_accuracy,
        description: f.properties.description,
        project_code: f.properties.project_code,
        created_by_username: f.properties.created_by_username,
        created_at: f.properties.created_at,
        updated_at: f.properties.updated_at,
      });
      feat.setId(f.id);
      return feat;
    });
    source.addFeatures(features);
  }, [collection]);

  // Push visibility and opacity into the OpenLayers vector layer.
  useEffect(() => {
    const layer = vectorLayerRef.current;
    if (!layer) return;
    layer.setVisible(controlPointsLayer?.visible ?? true);
    layer.setOpacity(controlPointsLayer?.opacity ?? 1);
  }, [controlPointsLayer]);

  // Swap the basemap when the store changes.
  useEffect(() => {
    const map = mapRef.current;
    const oldLayer = basemapLayerRef.current;
    if (!map || !oldLayer) return;
    if (oldLayer.get("basemapId") === basemap) return;

    const newLayer = createBasemapLayer(basemap);
    newLayer.set("basemapId", basemap);

    const layers = map.getLayers();
    layers.insertAt(0, newLayer);
    layers.remove(oldLayer);

    basemapLayerRef.current = newLayer;
  }, [basemap]);

  // Redraw the vector layer when the selection changes.
  useEffect(() => {
    vectorLayerRef.current?.changed();
  }, [selectedFeature]);

  return <div ref={containerRef} className="map" />;
}
