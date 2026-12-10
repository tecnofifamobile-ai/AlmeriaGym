/** An optical map only: never captures the page, photographs or user data. */
const maps = new Map<string, string>();

export function glassRefractionMap(
  width: number,
  height: number,
  padding = 0,
): string {
  const w = Math.min(1024, Math.max(1, Math.round(width)));
  const h = Math.min(96, Math.max(1, Math.round(height)));
  const pad = Math.min(4096, Math.max(0, Math.round(padding)));
  const totalWidth = w + 2 * pad;
  const resolution = totalWidth <= 8192 ? 2 : 1;
  const pixelWidth = totalWidth * resolution;
  const pixelHeight = h * resolution;
  const key = `${w}:${h}:${pad}`;
  const cached = maps.get(key);
  if (cached) return cached;
  const canvas = document.createElement("canvas");
  canvas.width = pixelWidth;
  canvas.height = pixelHeight;
  const context = canvas.getContext("2d");
  if (!context) return "";
  const pixels = context.createImageData(pixelWidth, pixelHeight);
  // Neutral overscan lets a single feImage move across the entire text plane.
  // No SVG compositing or asynchronously regenerated bitmap during movement.
  for (let i = 0; i < pixels.data.length; i += 4) {
    pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = 128;
    pixels.data[i + 3] = 255;
  }
  const radius = h / 2;
  const straight = Math.max(0, w / 2 - radius);
  for (let y = 0; y < pixelHeight; y++) {
    for (let x = 0; x < w * resolution; x++) {
      const px = (x + 0.5) / resolution - w / 2;
      const py = (y + 0.5) / resolution - h / 2;
      const nx = px - Math.max(-straight, Math.min(straight, px));
      const length = Math.hypot(nx, py) || 1;
      const depth = radius - length;
      // Zero displacement at BOTH sides of the rim: no seam or folded glyphs.
      // The wider rim supports up to 4.4 px of smooth deflection under pressure.
      const bend =
        depth > 0 && depth < 16 ? Math.sin((Math.PI * depth) / 16) ** 2 : 0;
      const i = (y * pixelWidth + x + pad * resolution) * 4;
      pixels.data[i] = Math.round(128 + (nx / length) * bend * 110);
      pixels.data[i + 1] = Math.round(128 + (py / length) * bend * 110);
      pixels.data[i + 2] = 128;
      pixels.data[i + 3] = 255;
    }
  }
  context.putImageData(pixels, 0, 0);
  const url = canvas.toDataURL("image/png");
  if (maps.size >= 48) maps.delete(maps.keys().next().value!);
  maps.set(key, url);
  return url;
}
