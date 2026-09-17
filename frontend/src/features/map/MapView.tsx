import { useEffect, useRef } from "react";
import Map from "ol/Map";
import View from "ol/View";
import TileLayer from "ol/layer/Tile";
import VectorLayer from "ol/layer/Vector";
import VectorSource from "ol/source/Vector";
import Feature from "ol/Feature";
import Point from "ol/geom/Point";
import LineString from "ol/geom/LineString";
import Polygon from "ol/geom/Polygon";
import Draw from "ol/interaction/Draw";
import { fromLonLat, toLonLat } from "ol/proj";
import type { FeatureLike } from "ol/Feature";
import { Circle as CircleStyle, Fill, Stroke, Style } from "ol/style";

import { useGeoOpsStore } from "../../app/store";
import { LAYER_IDS } from "../layers/types";
import type { ControlPointCollection } from "../../types/api";
import { createBasemapLayer } from "./basemaps";
import { BASE_POINT_STYLE, SELECTED_POINT_STYLE } from "./styles";
import {
  toUTM32N,
  lengthMeters,
  areaSquareMeters,
  formatDistance,
  formatArea,
} from "./measurement";

const ABUJA_CENTER = fromLonLat([7.4913, 9.0579]);

const MEASURE_STYLE = new Style({
  fill: new Fill({ color: "rgba(37, 99, 235, 0.15)" }),
  stroke: new Stroke({ color: "#2563eb", width: 2, lineDash: [6, 4] }),
  image: new CircleStyle({
    radius: 5,
    fill: new Fill({ color: "#2563eb" }),
    stroke: new Stroke({ color: "#ffffff", width: 2 }),
  }),
});

function coordsOfGeometry(geom: LineString | Polygon): number[][] {
  if (geom instanceof Polygon) {
    return geom.getCoordinates()[0];
  }
  return geom.getCoordinates();
}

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

  const measureSourceRef = useRef<VectorSource | null>(null);
  const measureLayerRef = useRef<VectorLayer<VectorSource> | null>(null);
  const drawInteractionRef = useRef<Draw | null>(null);

  const setCursorLngLat = useGeoOpsStore((s) => s.setCursorLngLat);
  const setZoom = useGeoOpsStore((s) => s.setZoom);
  const controlPointsLayer = useGeoOpsStore(
    (s) => s.layers[LAYER_IDS.CONTROL_POINTS],
  );
  const basemap = useGeoOpsStore((s) => s.basemap);
  const selectedFeature = useGeoOpsStore((s) => s.selectedFeature);
  const selectFeature = useGeoOpsStore((s) => s.selectFeature);
  const activeTool = useGeoOpsStore((s) => s.activeTool);
  const setMeasurementReadout = useGeoOpsStore((s) => s.setMeasurementReadout);

  // ------------------------------------------------------------------
  // Create the map once.
  // ------------------------------------------------------------------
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

    const measureSource = new VectorSource();
    measureSourceRef.current = measureSource;
    const measureLayer = new VectorLayer({
      source: measureSource,
      style: MEASURE_STYLE,
    });
    measureLayerRef.current = measureLayer;

    const initialBasemap = createBasemapLayer(
      useGeoOpsStore.getState().basemap,
    );
    basemapLayerRef.current = initialBasemap;

    const view = new View({ center: ABUJA_CENTER, zoom: 13 });

    const map = new Map({
      target: containerRef.current,
      layers: [initialBasemap, vectorLayer, measureLayer],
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

    // Feature selection on click. Disabled while a drawing tool is active,
    // because the Draw interaction also listens on the map.
    map.on("singleclick", (evt) => {
      if (useGeoOpsStore.getState().activeTool !== "none") return;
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
      if (drawInteractionRef.current) {
        map.removeInteraction(drawInteractionRef.current);
        drawInteractionRef.current = null;
      }
      map.setTarget(undefined);
      mapRef.current = null;
      sourceRef.current = null;
      vectorLayerRef.current = null;
      basemapLayerRef.current = null;
      measureSourceRef.current = null;
      measureLayerRef.current = null;
    };
  }, [setCursorLngLat, setZoom, selectFeature]);

  // ------------------------------------------------------------------
  // Populate control point features when the collection changes.
  // ------------------------------------------------------------------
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

  // ------------------------------------------------------------------
  // Layer visibility and opacity.
  // ------------------------------------------------------------------
  useEffect(() => {
    const layer = vectorLayerRef.current;
    if (!layer) return;
    layer.setVisible(controlPointsLayer?.visible ?? true);
    layer.setOpacity(controlPointsLayer?.opacity ?? 1);
  }, [controlPointsLayer]);

  // ------------------------------------------------------------------
  // Basemap swap.
  // ------------------------------------------------------------------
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

  // ------------------------------------------------------------------
  // Redraw the vector layer when the selection changes.
  // ------------------------------------------------------------------
  useEffect(() => {
    vectorLayerRef.current?.changed();
  }, [selectedFeature]);

  // ------------------------------------------------------------------
  // Draw interaction for measurement tools.
  // ------------------------------------------------------------------
  useEffect(() => {
    const map = mapRef.current;
    const measureSource = measureSourceRef.current;
    if (!map || !measureSource) return;

    // Clear any previous interaction.
    if (drawInteractionRef.current) {
      map.removeInteraction(drawInteractionRef.current);
      drawInteractionRef.current = null;
    }
    measureSource.clear();
    setMeasurementReadout(null);

    if (activeTool !== "measure-distance" && activeTool !== "measure-area") {
      return;
    }

    const type = activeTool === "measure-distance" ? "LineString" : "Polygon";
    const draw = new Draw({ source: measureSource, type });
    drawInteractionRef.current = draw;
    map.addInteraction(draw);

    const updateReadout = (geom: LineString | Polygon | null) => {
      if (!geom) {
        setMeasurementReadout(null);
        return;
      }
      const utm = toUTM32N(coordsOfGeometry(geom));
      if (activeTool === "measure-distance") {
        setMeasurementReadout(formatDistance(lengthMeters(utm)));
      } else {
        setMeasurementReadout(formatArea(areaSquareMeters(utm)));
      }
    };

    draw.on("drawstart", (evt) => {
      const geom = evt.feature.getGeometry();
      updateReadout(geom as LineString | Polygon);
    });

    draw.on("drawend", (evt) => {
      const geom = evt.feature.getGeometry();
      updateReadout(geom as LineString | Polygon);
    });

    // Live readout while drawing.
    measureSource.on("addfeature", () => {
      const features = measureSource.getFeatures();
      const last = features[features.length - 1];
      if (!last) return;
      updateReadout(last.getGeometry() as LineString | Polygon);
    });

    return () => {
      if (drawInteractionRef.current) {
        map.removeInteraction(drawInteractionRef.current);
        drawInteractionRef.current = null;
      }
      setMeasurementReadout(null);
    };
  }, [activeTool, setMeasurementReadout]);

  // ------------------------------------------------------------------
  // Track geometry changes while drawing (live update on pointer move).
  // ------------------------------------------------------------------
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const handlePointerMove = () => {
      const draw = drawInteractionRef.current;
      if (!draw) return;
      const source = measureSourceRef.current;
      if (!source) return;
      const features = source.getFeatures();
      const last = features[features.length - 1];
      if (!last) return;
      const geom = last.getGeometry();
      if (!geom) return;
      const utm = toUTM32N(coordsOfGeometry(geom as LineString | Polygon));
      const tool = useGeoOpsStore.getState().activeTool;
      if (tool === "measure-distance") {
        setMeasurementReadout(formatDistance(lengthMeters(utm)));
      } else if (tool === "measure-area") {
        setMeasurementReadout(formatArea(areaSquareMeters(utm)));
      }
    };

    map.on("pointermove", handlePointerMove);
    return () => {
      map.un("pointermove", handlePointerMove);
    };
  }, [setMeasurementReadout]);

  return <div ref={containerRef} className="map" />;
}
