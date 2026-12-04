// Compose generated sprites onto a ground-coloured sheet.
export function createSheet(width, height, [r, g, b]) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < data.length; i += 4) data.set([r, g, b, 255], i);
  return { width, height, data };
}

export function blit(sheet, sprite, x, y) {
  const ox = Math.round(x) - sprite.anchorX;
  const oy = Math.round(y) - sprite.anchorY;
  for (let sy = 0; sy < sprite.height; sy++) {
    const dy = oy + sy;
    if (dy < 0 || dy >= sheet.height) continue;
    for (let sx = 0; sx < sprite.width; sx++) {
      const dx = ox + sx;
      if (dx < 0 || dx >= sheet.width) continue;
      const s = (sy * sprite.width + sx) * 4;
      const a = sprite.data[s + 3] / 255;
      if (!a) continue;
      const d = (dy * sheet.width + dx) * 4;
      for (let k = 0; k < 3; k++) sheet.data[d + k] = sprite.data[s + k] * a + sheet.data[d + k] * (1 - a);
    }
  }
}

export function blitTree(sheet, tree, x, y) {
  blit(sheet, tree.shadow, x, y);
  blit(sheet, tree.litter, x, y);
  blit(sheet, tree, x, y);
}
