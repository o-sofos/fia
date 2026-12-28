/**
 * CSS colours and WCAG contrast, shared by the audit (`fia/a11y`) and the
 * compile-time check (`fia-analyzer`).
 */

/** A colour as red, green, blue (0–255) and alpha (0–1). */
export type RGBA = [number, number, number, number];

const NAMED_COLORS: Record<string, string> = {
  black: "000000", white: "ffffff", red: "ff0000", green: "008000", blue: "0000ff", yellow: "ffff00",
  gray: "808080", grey: "808080", silver: "c0c0c0", maroon: "800000", purple: "800080", fuchsia: "ff00ff",
  magenta: "ff00ff", lime: "00ff00", olive: "808000", navy: "000080", teal: "008080", aqua: "00ffff",
  cyan: "00ffff", orange: "ffa500", lightgray: "d3d3d3", lightgrey: "d3d3d3", darkgray: "a9a9a9",
  darkgrey: "a9a9a9", dimgray: "696969", dimgrey: "696969", gainsboro: "dcdcdc", whitesmoke: "f5f5f5",
  pink: "ffc0cb", brown: "a52a2a", gold: "ffd700", darkblue: "00008b", darkred: "8b0000",
  darkgreen: "006400", lightblue: "add8e6", lightyellow: "ffffe0", beige: "f5f5dc", ivory: "fffff0",
};

/** Parses hex, rgb()/rgba(), hsl()/hsla() and common named colours. */
export function parseColor(input: string): RGBA | undefined {
  let v = input.trim().toLowerCase();
  if (!v) return undefined;
  if (v === "transparent") return [0, 0, 0, 0];
  const named = NAMED_COLORS[v];
  if (named) v = `#${named}`;
  if (v.startsWith("#")) {
    let hex = v.slice(1);
    if (hex.length === 3 || hex.length === 4) hex = [...hex].map((c) => c + c).join("");
    if (!/^[0-9a-f]{6}(?:[0-9a-f]{2})?$/.test(hex)) return undefined;
    const n = (i: number): number => Number.parseInt(hex.slice(i, i + 2), 16);
    return [n(0), n(2), n(4), hex.length === 8 ? n(6) / 255 : 1];
  }
  const m = /^(rgba?|hsla?)\((.*)\)$/.exec(v);
  if (!m) return undefined;
  const parts = m[2]!.split(/[\s,/]+/).filter(Boolean);
  if (parts.length < 3) return undefined;
  const num = (p: string, scale: number): number => (p.endsWith("%") ? (Number.parseFloat(p) / 100) * scale : Number.parseFloat(p));
  const alpha = parts[3] === undefined ? 1 : num(parts[3], 1);
  let rgb: [number, number, number];
  if (m[1]!.startsWith("rgb")) {
    rgb = [num(parts[0]!, 255), num(parts[1]!, 255), num(parts[2]!, 255)];
  } else {
    const h = ((Number.parseFloat(parts[0]!) % 360) + 360) % 360;
    const s = num(parts[1]!, 1);
    const l = num(parts[2]!, 1);
    const k = (n: number): number => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = (n: number): number => 255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)));
    rgb = [f(0), f(8), f(4)];
  }
  const out: RGBA = [rgb[0], rgb[1], rgb[2], alpha];
  return out.some(Number.isNaN) ? undefined : out;
}

/** One colour over another. */
export function blend(top: RGBA, bottom: RGBA): RGBA {
  const a = top[3] + bottom[3] * (1 - top[3]);
  if (a === 0) return [0, 0, 0, 0];
  const c = (i: number): number => (top[i]! * top[3] + bottom[i]! * bottom[3] * (1 - top[3])) / a;
  return [c(0), c(1), c(2), a];
}

/** How light an opaque colour is, 0 to 1. */
export function luminance(c: RGBA): number {
  const ch = (v: number): number => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * ch(c[0]) + 0.7152 * ch(c[1]) + 0.0722 * ch(c[2]);
}

/** The contrast ratio of two opaque colours, 1 to 21. */
export function ratio(a: RGBA, b: RGBA): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** A colour as `#rrggbb`. */
export const hex = (c: RGBA): string =>
  `#${[c[0], c[1], c[2]].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
