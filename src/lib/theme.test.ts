import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { resolveMode } from "./theme";

describe("theme choice", () => {
  it("defaults to White", () => {
    expect(resolveMode(null, false)).toBe("white");
    expect(resolveMode(undefined, true)).toBe("white");
  });
  it("follows the device when set to system", () => {
    expect(resolveMode("system", false)).toBe("white");
    expect(resolveMode("system", true)).toBe("night");
  });
  it("keeps an explicit choice whatever the device says", () => {
    expect(resolveMode("offwhite", true)).toBe("offwhite");
    expect(resolveMode("night", false)).toBe("night");
  });
});

// ── WCAG AA on the Default skin's tokens, read from the real stylesheet ──
const css = readFileSync("src/styles.css", "utf8");
function block(selector: string): Record<string, string> {
  const i = css.indexOf(selector);
  if (i < 0) throw new Error(`missing ${selector}`);
  const body = css.slice(css.indexOf("{", i) + 1, css.indexOf("}", i));
  const out: Record<string, string> = {};
  for (const m of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out[m[1]!] = m[2]!.trim();
  return out;
}
const white = block('html[data-skin="default"][data-mode="white"]');
const modes: Record<string, Record<string, string>> = {
  white,
  offwhite: { ...white, ...block('html[data-skin="default"][data-mode="offwhite"]') },
  night: { ...white, ...block('html[data-skin="default"][data-mode="night"]') },
};
const hex = (v: string): [number, number, number] => {
  const h = v.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
};
const lum = ([r, g, b]: [number, number, number]) => {
  const f = (c: number) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const contrast = (a: [number, number, number], b: [number, number, number]) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};
/** Paint an rgba() token over a solid surface. */
const over = (rgba: string, base: [number, number, number]): [number, number, number] => {
  const [r, g, b, a] = rgba.match(/[\d.]+/g)!.map(Number) as [number, number, number, number];
  return [r, g, b].map((c, i) => Math.round(c * a + base[i]! * (1 - a))) as [number, number, number];
};

describe.each(Object.keys(modes))("Default skin · %s passes WCAG AA", (mode) => {
  const t = modes[mode]!;
  const pairs: [string, string][] = [
    ["--foreground", "--background"], ["--foreground", "--card"], ["--foreground", "--muted"],
    ["--muted-foreground", "--background"], ["--muted-foreground", "--card"],
    ["--primary-foreground", "--primary"], ["--accent-foreground", "--accent"],
    ["--accent-ink", "--card"], ["--accent-ink", "--background"],
    ["--teal-ink", "--card"], ["--teal-ink", "--background"],
    ["--olive-ink", "--card"], ["--peri-ink", "--card"], ["--blush-ink", "--card"],
    ["--danger", "--card"], ["--danger", "--background"],
    ["--underline", "--card"],
    ["--soft-hero-foreground", "--soft-hero"], ["--soft-hero-muted", "--soft-hero"],
  ];
  it.each(pairs)("%s on %s", (fg, bg) => {
    // --underline is a decorative stroke, so it needs the 3:1 non-text ratio.
    const min = fg === "--underline" ? 3 : 4.5;
    expect(contrast(hex(t[fg]!), hex(t[bg]!))).toBeGreaterThanOrEqual(min);
  });
  it("text stays readable on a Scripture highlight", () => {
    for (const surface of ["--card", "--background"]) {
      expect(contrast(hex(t["--foreground"]!), over(t["--highlight"]!, hex(t[surface]!)))).toBeGreaterThanOrEqual(4.5);
    }
  });
  it("Pray ink reads on olive and on the Covered pill", () => {
    const olive = hex(t["--sec-pray"]!);
    expect(contrast(hex(t["--accent-foreground"]!), olive)).toBeGreaterThanOrEqual(4.5);
    const pill = over(`rgba(${olive.join(",")},0.4)`, hex(t["--card"]!));
    expect(contrast(hex(t["--soft-hero-foreground"]!), pill)).toBeGreaterThanOrEqual(4.5);
  });
  it("the active bottom-bar icon stands out", () => {
    const bg = hex(t["--card"]!);
    const fg = t["--nav-active-fg"]!.startsWith("var") ? t["--foreground"]! : t["--nav-active-fg"]!;
    expect(contrast(hex(fg), bg)).toBeGreaterThanOrEqual(3);
  });
  it("sidebar labels stay readable on the subtle selected surface", () => {
    const fg = t["--nav-active-fg"]!.startsWith("var") ? t["--foreground"]! : t["--nav-active-fg"]!;
    expect(contrast(hex(fg), hex(t["--background"]!))).toBeGreaterThanOrEqual(4.5);
  });
});
