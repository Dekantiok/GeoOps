export const LAYER_IDS = {
  CONTROL_POINTS: "control-points",
} as const;

export type LayerId = (typeof LAYER_IDS)[keyof typeof LAYER_IDS];

export function layerKey(id: number): string {
  return `layer-${id}`;
}
