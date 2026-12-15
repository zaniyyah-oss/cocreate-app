import { describe, expect, it } from "vitest";
import { greetingFor } from "./greeting";

describe("greetingFor", () => {
  it("says good morning from 5 AM until noon", () => {
    expect(greetingFor(5, "Zaniyyah")).toBe("Good morning, Zaniyyah");
    expect(greetingFor(11, "Zaniyyah")).toBe("Good morning, Zaniyyah");
  });
  it("says good afternoon from noon until 5 PM", () => {
    expect(greetingFor(12)).toBe("Good afternoon");
    expect(greetingFor(16)).toBe("Good afternoon");
  });
  it("says good evening from 5 PM through 4:59 AM", () => {
    expect(greetingFor(17)).toBe("Good evening");
    expect(greetingFor(23)).toBe("Good evening");
    expect(greetingFor(0)).toBe("Good evening");
    expect(greetingFor(4)).toBe("Good evening");
  });
  it("uses only the first name", () => {
    expect(greetingFor(20, "  Zaniyyah Blue ")).toBe("Good evening, Zaniyyah");
  });
});
