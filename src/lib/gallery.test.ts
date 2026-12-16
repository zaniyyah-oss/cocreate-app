import { describe, expect, it } from "vitest";
import { collectGalleryPaths, insertOrdered, movePhoto, normalizePhotos, photoPath, rowCaption, takeFiles, type GalleryPhoto } from "./gallery";

const U = "11111111-1111-4111-8111-111111111111";
const id = (n: number) => `0000000${n}-0000-4000-8000-000000000000`;
const ph = (n: number, caption?: string): GalleryPhoto => ({ path: photoPath(U, id(n)), width: 100, height: 80, ...(caption ? { caption } : {}) });

describe("photo gallery rules", () => {
  it("holds at most 5 photos, in the order they were picked", () => {
    expect(takeFiles(["a", "b", "c", "d", "e", "f", "g"], 0)).toEqual({ take: ["a", "b", "c", "d", "e"], dropped: 2 });
    expect(takeFiles(["a", "b", "c"], 3)).toEqual({ take: ["a", "b"], dropped: 1 });
    expect(takeFiles(["a"], 5)).toEqual({ take: [], dropped: 1 });
    expect(normalizePhotos([1, 2, 3, 4, 5, 6].map((n) => ph(n)))).toHaveLength(5);
  });
  it("ignores broken or repeated entries in a saved document", () => {
    expect(normalizePhotos([ph(1), null, { caption: "x" }, ph(1), "nope"])).toEqual([ph(1)]);
    expect(normalizePhotos("not a list")).toEqual([]);
  });
  it("keeps the picked order even when uploads finish out of order", () => {
    const orders = new Map<string, number>();
    const add = (list: GalleryPhoto[], n: number) => { orders.set(ph(n).path, n); return insertOrdered(list, ph(n), n, orders); };
    let list: GalleryPhoto[] = [];
    for (const n of [3, 1, 2]) list = add(list, n);
    expect(list.map((p) => p.path)).toEqual([ph(1).path, ph(2).path, ph(3).path]);
    // photos that were already there stay in front of newly added ones
    const older = { ...ph(9) };
    expect(insertOrdered([older, ph(3)], ph(2), 2, orders).map((p) => p.path)).toEqual([older.path, ph(2).path, ph(3).path]);
  });
  it("never grows past 5 when a late upload lands", () => {
    const full = [1, 2, 3, 4, 5].map((n) => ph(n));
    expect(insertOrdered(full, ph(6), 6, new Map())).toBe(full);
  });
  it("reorders by moving one photo", () => {
    expect(movePhoto(["a", "b", "c", "d"], 0, 2)).toEqual(["b", "c", "a", "d"]);
    expect(movePhoto(["a", "b", "c"], 2, 0)).toEqual(["c", "a", "b"]);
    const same = ["a", "b"];
    expect(movePhoto(same, 1, 1)).toBe(same);
  });
  it("finds gallery photo paths in documents and HTML, and nothing else", () => {
    const doc = { type: "doc", content: [{ type: "photoGallery", attrs: { photos: [ph(1), ph(2)] } }, { type: "image", attrs: { src: `https://x/storage/workspace-media/${U}/${id(7)}.jpg?token=1` } }] };
    expect(collectGalleryPaths(doc)).toEqual([ph(1).path, ph(2).path]);
    expect(collectGalleryPaths(`<div data-photos="[{&quot;path&quot;:&quot;${ph(3).path}&quot;}]"></div>`)).toEqual([ph(3).path]);
    expect(collectGalleryPaths(null)).toEqual([]);
  });
  it("writes the line under the swipe row", () => {
    const list = [ph(1, "Sunrise"), ph(2), ph(3)];
    expect(rowCaption(list, 0, "Retreat")).toBe("Sunrise · 1 of 3");
    expect(rowCaption(list, 1, "Retreat")).toBe("Retreat · 2 of 3");
    expect(rowCaption(list, 1, "")).toBe("2 of 3");
    expect(rowCaption([ph(1)], 0, "")).toBe("");
  });
});

import { keepOriginalImage } from "./gallery";
describe("single picture upload", () => {
  it("converts iPhone photos even when the browser reports no type", () => {
    expect(keepOriginalImage({ type: "", name: "IMG_1.HEIC", size: 1000 })).toBe(false);
    expect(keepOriginalImage({ type: "image/heic", name: "a", size: 1000 })).toBe(false);
  });
  it("keeps small ordinary pictures and shrinks large ones", () => {
    expect(keepOriginalImage({ type: "image/png", name: "a.png", size: 500_000 })).toBe(true);
    expect(keepOriginalImage({ type: "image/jpeg", name: "a.jpg", size: 6_000_000 })).toBe(false);
    expect(keepOriginalImage({ type: "image/gif", name: "a.gif", size: 6_000_000 })).toBe(true);
  });
});
