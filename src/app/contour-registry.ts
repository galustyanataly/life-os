import rawRegistry from "./contour-registry.data.json";
export interface ContourDefinition {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly group: string;
  readonly icon: string;
  readonly summary: string;
}
export const CONTOUR_COUNT = 28;
export const contourRegistry = rawRegistry as readonly ContourDefinition[];
if (contourRegistry.length !== CONTOUR_COUNT) throw new Error("Invalid contour count");
