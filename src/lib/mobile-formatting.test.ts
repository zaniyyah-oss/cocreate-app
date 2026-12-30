import { describe, expect, it } from "vitest";
import { formattingBarPosition, showSelectionFormatting } from "../components/workspace/mobile-formatting";

describe("phone formatting", () => {
  it("pins to the visible lower edge when the keyboard resizes and pans the page", () => {
    expect(formattingBarPosition({ offsetTop: 120, offsetLeft: 0, height: 470, width: 428 }, 47)).toEqual({ top: 543, left: 0, width: 428 });
  });
  it("keeps controls within a zoomed visual viewport", () => {
    expect(formattingBarPosition({ offsetTop: 40, offsetLeft: 18, height: 600, width: 320 }, 47)).toEqual({ top: 593, left: 18, width: 320 });
  });
  it("hides the phone popup only while the formatting bar is visible", () => {
    expect(showSelectionFormatting(true, true, true)).toBe(false);
    expect(showSelectionFormatting(true, false, true)).toBe(true);
    expect(showSelectionFormatting(false, true, true)).toBe(true);
    expect(showSelectionFormatting(true, false, false)).toBe(false);
  });
});
