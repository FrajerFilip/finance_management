/** Vykreslí shrnutí měsíce do PNG (1080 × 1350, formát pro Instagram/WhatsApp). Vše lokálně v prohlížeči. */

export interface SummaryTile {
  label: string;
  value: string;
  sub?: string;
}

export interface SummaryImage {
  title: string;
  subtitle: string;
  hero: { label: string; value: string };
  tiles: SummaryTile[];
  footer: string;
  dark?: boolean;
}

const W = 1080;
const H = 1350;
const FONT = '"IBM Plex Sans", system-ui, sans-serif';
const MONO = FONT; // částky: stejná rodina, číslice pevné šířky

function fit(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, size: number, weight = 500, family = FONT): number {
  let s = size;
  ctx.font = `${weight} ${s}px ${family}`;
  while (ctx.measureText(text).width > maxWidth && s > 18) {
    s -= 2;
    ctx.font = `${weight} ${s}px ${family}`;
  }
  return s;
}

/** Písma musí být načtená, jinak by canvas kreslil náhradním písmem. */
export async function ensureFonts() {
  await Promise.all([document.fonts.load(`500 40px ${FONT}`), document.fonts.load(`400 40px ${FONT}`)]).catch(() => {});
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawSummary(canvas: HTMLCanvasElement, d: SummaryImage) {
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const c = d.dark
    ? { bg: "#121311", card: "#1f221e", fg: "#ecebe6", muted: "#9a998f", accent: "#5cc19b", heroBg: "#1f5c4a", heroFg: "#ffffff" }
    : { bg: "#f6f5f1", card: "#ffffff", fg: "#1c1b18", muted: "#6b6860", accent: "#1f5c4a", heroBg: "#1f5c4a", heroFg: "#ffffff" };

  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, W, H);

  // hlavička
  ctx.fillStyle = c.accent;
  ctx.font = `500 32px ${FONT}`;
  ctx.fillText(d.subtitle, 80, 130);
  ctx.fillStyle = c.fg;
  fit(ctx, d.title, W - 160, 76, 500);
  ctx.fillText(d.title, 80, 220);

  // hlavní číslo
  roundRect(ctx, 80, 280, W - 160, 260, 40);
  ctx.fillStyle = c.heroBg;
  ctx.fill();
  ctx.fillStyle = c.heroFg;
  ctx.globalAlpha = 0.85;
  ctx.font = `400 34px ${FONT}`;
  ctx.fillText(d.hero.label, 130, 360);
  ctx.globalAlpha = 1;
  fit(ctx, d.hero.value, W - 260, 100, 500, MONO);
  ctx.fillText(d.hero.value, 130, 480);

  // dlaždice 2 × n
  const gap = 32;
  const tw = (W - 160 - gap) / 2;
  const th = 190;
  d.tiles.slice(0, 6).forEach((t, i) => {
    const x = 80 + (i % 2) * (tw + gap);
    const y = 580 + Math.floor(i / 2) * (th + gap);
    roundRect(ctx, x, y, tw, th, 32);
    ctx.fillStyle = c.card;
    ctx.fill();
    ctx.fillStyle = c.muted;
    fit(ctx, t.label, tw - 70, 28, 400);
    ctx.fillText(t.label, x + 36, y + 58);
    ctx.fillStyle = c.fg;
    fit(ctx, t.value, tw - 70, 48, 500, /\d/.test(t.value) ? MONO : FONT);
    ctx.fillText(t.value, x + 36, y + 128);
    if (t.sub) {
      ctx.fillStyle = c.muted;
      fit(ctx, t.sub, tw - 70, 24, 400);
      ctx.fillText(t.sub, x + 36, y + 166);
    }
  });

  ctx.fillStyle = c.muted;
  ctx.font = `400 26px ${FONT}`;
  ctx.fillText(d.footer, 80, H - 70);
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Obrázek se nepodařilo vytvořit"))), "image/png"));
}
