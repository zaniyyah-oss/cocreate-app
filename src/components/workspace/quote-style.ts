import { Extension } from "@tiptap/core";

export const DEFAULT_QUOTE_LINE_COLOR = "#FFD23F";

/** Colors come from the native color picker; reject unsafe saved/CSS values. */
export function safeQuoteLineColor(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const color = value.trim();
  return /^#(?:[\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})$/i.test(color) ? color.toUpperCase() : null;
}

/** A portable blockquote attribute: JSON keeps the color and HTML carries it too. */
export const QuoteStyle = Extension.create({
  name: "quoteStyle",

  addGlobalAttributes() {
    return [{
      types: ["blockquote"],
      attributes: {
        lineColor: {
          default: null,
          parseHTML: (el: HTMLElement) => safeQuoteLineColor(el.getAttribute("data-quote-color")),
          renderHTML: (attrs: { lineColor?: unknown }) => {
            const color = safeQuoteLineColor(attrs.lineColor);
            return color ? { "data-quote-color": color, style: `border-left-color:${color}` } : {};
          },
        },
      },
    }];
  },
});
