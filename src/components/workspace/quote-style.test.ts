import { describe, expect, it } from "vitest";
import { indentHTMLAttributes } from "./indent-extension";
import { safeQuoteLineColor } from "./quote-style";

describe("quote indentation and line color", () => {
  it("moves the whole quote, including its line, when indented", () => {
    expect(indentHTMLAttributes("blockquote", 2)).toEqual({
      "data-indent": "2",
      style: "margin-left:48px;",
    });
  });

  it("keeps the existing content indentation for other blocks", () => {
    expect(indentHTMLAttributes("paragraph", 2)).toEqual({
      "data-indent": "2",
      style: "padding-left:48px;",
    });
  });

  it("accepts any hex color from the custom picker and rejects unsafe values", () => {
    expect(safeQuoteLineColor("#a1b2c3")).toBe("#A1B2C3");
    expect(safeQuoteLineColor("#fff")).toBe("#FFF");
    expect(safeQuoteLineColor("red;position:fixed")).toBeNull();
    expect(safeQuoteLineColor(null)).toBeNull();
  });
});
