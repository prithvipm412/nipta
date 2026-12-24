export const MAX_UPLOAD_BYTES = 4_000_000;
export const CHECK_WIDTH = 1000;

export type PhotoProblem = "small" | "dark" | "blurry";

const MIN_SIDE = 500;
const MIN_BRIGHTNESS = 50;
// Measured on the test letters at 1000px wide: the blurry one scores 18, the worst readable one 321.
const MIN_SHARPNESS = 100;

/** Looks at brightness and edge sharpness, given the photo in grey at CHECK_WIDTH. */
export function findPhotoProblem(grey: Uint8Array, width: number, height: number, shortSide: number): PhotoProblem | null {
  if (shortSide < MIN_SIDE) return "small";
  let light = 0;
  let edges = 0;
  let edgesSquared = 0;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      const edge = 4 * grey[i] - grey[i - 1] - grey[i + 1] - grey[i - width] - grey[i + width];
      light += grey[i];
      edges += edge;
      edgesSquared += edge * edge;
    }
  }
  const count = (width - 2) * (height - 2);
  if (light / count < MIN_BRIGHTNESS) return "dark";
  return edgesSquared / count - (edges / count) ** 2 < MIN_SHARPNESS ? "blurry" : null;
}
