import { useGeoOpsStore } from "../../app/store";

const FIELD_ORDER = [
  "code",
  "name",
  "project_code",
  "elevation",
  "horizontal_accuracy",
  "vertical_accuracy",
  "description",
  "created_by_username",
  "created_at",
  "updated_at",
];

const FIELD_LABELS: Record<string, string> = {
  code: "Code",
  name: "Name",
  project_code: "Project",
  elevation: "Elevation (m)",
  horizontal_accuracy: "Horizontal accuracy (m)",
  vertical_accuracy: "Vertical accuracy (m)",
  description: "Description",
  created_by_username: "Created by",
  created_at: "Created",
  updated_at: "Updated",
};

function formatValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
    return new Date(value).toLocaleString();
  }
  if (typeof value === "number") {
    return Number.isInteger(value) ? String(value) : value.toFixed(6).replace(/\.?0+$/, "");
  }
  return String(value);
}

export default function InspectorPanel() {
  const selectedFeature = useGeoOpsStore((s) => s.selectedFeature);

  if (!selectedFeature) {
    return (
      <aside className="panel inspector-panel">
        <div className="panel-header">Inspector</div>
        <div className="panel-body">
          <p className="panel-empty">Select a feature on the map.</p>
        </div>
      </aside>
    );
  }

  const props = selectedFeature.properties;

  return (
    <aside className="panel inspector-panel">
      <div className="panel-header">Inspector</div>
      <div className="panel-body">
        <dl className="inspector-list">
          {FIELD_ORDER.filter((key) => key in props).map((key) => (
            <div className="inspector-row" key={key}>
              <dt>{FIELD_LABELS[key] ?? key}</dt>
              <dd>{formatValue(props[key])}</dd>
            </div>
          ))}
        </dl>
      </div>
    </aside>
  );
}
