export type Trade = 'farmer' | 'woodcutter' | 'hunter' | 'builder' | 'guard' | 'trader';

type Ctx = CanvasRenderingContext2D;
const INK = '#211b19';
const px = (c: Ctx, color: string, x: number, y: number, w: number, h: number) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
const framed = (c: Ctx, color: string, x: number, y: number, w: number, h: number) => { px(c, INK, x - 1, y - 1, w + 2, h + 2); px(c, color, x, y, w, h); };

/** Floor props in the lower-right corner of the room. They do not block movement. */
function floorProps(c: Ctx, trade: Trade): void {
  const x = 142, y = 118;
  px(c, 'rgba(20,10,6,0.25)', x, y + 24, 56, 4);
  if (trade === 'farmer') {
    for (let i = 0; i < 3; i++) { framed(c, '#c9a96a', x + i * 12, y + 8, 10, 16); px(c, '#e3cf94', x + i * 12 + 1, y + 9, 3, 12); px(c, '#6c5a38', x + i * 12 + 2, y + 6, 6, 3); }
    framed(c, '#8a5c38', x + 38, y + 12, 16, 12); px(c, '#e8a43a', x + 40, y + 10, 4, 4); px(c, '#d9602a', x + 46, y + 11, 4, 4); px(c, '#7aa84a', x + 43, y + 13, 5, 3);
  } else if (trade === 'woodcutter') {
    for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) { framed(c, '#7d5233', x + i * 10 + r * 5, y + 18 - r * 8, 9, 8); px(c, '#d3a56c', x + i * 10 + r * 5 + 3, y + 21 - r * 8, 3, 2); }
    framed(c, '#a9764c', x + 44, y + 6, 6, 18); px(c, '#9aa3b2', x + 38, y + 4, 8, 6);
  } else if (trade === 'hunter') {
    framed(c, '#6a4229', x, y + 2, 4, 22); framed(c, '#6a4229', x + 18, y + 2, 4, 22); px(c, INK, x, y + 4, 22, 2);
    framed(c, '#a47a52', x + 4, y + 6, 14, 14); px(c, '#c9a070', x + 6, y + 8, 10, 4); px(c, '#7d5d3b', x + 8, y + 14, 6, 4);
    framed(c, '#8a5c38', x + 30, y + 4, 3, 20); px(c, '#d6b877', x + 25, y + 5, 2, 18); px(c, '#d6b877', x + 36, y + 5, 2, 18);
  } else if (trade === 'builder') {
    for (let i = 0; i < 3; i++) framed(c, '#b88652', x + 2, y + 10 + i * 5, 30, 4);
    framed(c, '#6a4229', x + 38, y + 10, 14, 14); px(c, '#9aa3b2', x + 40, y + 12, 10, 3); px(c, '#c85a3f', x + 42, y + 5, 6, 5); px(c, '#6a4229', x + 44, y + 9, 2, 3);
  } else if (trade === 'guard') {
    framed(c, '#6a4229', x, y + 2, 28, 4); framed(c, '#6a4229', x + 2, y + 2, 4, 22); framed(c, '#6a4229', x + 22, y + 2, 4, 22);
    px(c, '#c5ccd8', x + 9, y - 6, 2, 18); px(c, '#c5ccd8', x + 15, y - 8, 2, 20);
    framed(c, '#4f78a8', x + 38, y + 6, 14, 16); px(c, '#e9d36b', x + 44, y + 8, 2, 12); px(c, '#e9d36b', x + 40, y + 13, 10, 2);
  } else {
    for (const [dx, dy] of [[0, 8], [14, 8], [7, 0]] as const) { framed(c, '#a47a52', x + dx, y + dy + 4, 12, 12); px(c, '#6a4229', x + dx + 5, y + dy + 4, 2, 12); }
    framed(c, '#d9a457', x + 34, y + 14, 18, 10); px(c, '#f0c75e', x + 38, y + 12, 3, 3); px(c, '#f0c75e', x + 44, y + 12, 3, 3);
  }
}

/** Wall decoration above the workbench. */
function wallProps(c: Ctx, trade: Trade): void {
  const colors: Record<Trade, string> = { farmer: '#83a94d', woodcutter: '#98613a', hunter: '#5d7950', builder: '#a7a39a', guard: '#4f78a8', trader: '#c36a52' };
  framed(c, colors[trade], 106, 6, 22, 14);
  px(c, '#fff4d7', 110, 10, 14, 2);
  px(c, '#fff4d7', 110, 14, 9, 2);
}

export function paintTrade(c: Ctx, trade: Trade | undefined): void {
  if (!trade) return;
  floorProps(c, trade);
  wallProps(c, trade);
}

export const TRADE_TITLE: Record<Trade, string> = {
  farmer: "Farmer's home", woodcutter: "Woodcutter's home", hunter: "Hunter's home",
  builder: "Builder's home", guard: "Guard's quarters", trader: "Trader's home",
};
