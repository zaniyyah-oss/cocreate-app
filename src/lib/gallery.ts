/** Pure rules for the photo gallery block (no browser or backend access). */

export type GalleryPhoto = { path: string; caption?: string; width: number; height: number };

export const MAX_GALLERY_PHOTOS = 5;

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
/** `{user id}/g-{photo id}.jpg`: the only shape a gallery photo path takes. */
const PATH_RE = new RegExp(`${UUID}/g-${UUID}\\.jpg`, "g");

export function photoPath(userId: string, photoId: string): string {
  return `${userId}/g-${photoId}.jpg`;
}

/** Whatever a document holds, turned into a safe list of at most five photos. */
export function normalizePhotos(value: unknown): GalleryPhoto[] {
  if (!Array.isArray(value)) return [];
  const out: GalleryPhoto[] = [];
  const seen = new Set<string>();
  for (const raw of value) {
    if (!raw || typeof raw !== "object") continue;
    const r = raw as Record<string, unknown>;
    const path = typeof r.path === "string" ? r.path : "";
    if (!path || seen.has(path)) continue;
    seen.add(path);
    const photo: GalleryPhoto = {
      path,
      width: Number(r.width) > 0 ? Number(r.width) : 0,
      height: Number(r.height) > 0 ? Number(r.height) : 0,
    };
    if (typeof r.caption === "string" && r.caption.trim()) photo.caption = r.caption;
    out.push(photo);
    if (out.length === MAX_GALLERY_PHOTOS) break;
  }
  return out;
}

/** Which of the picked files fit, in the order they were picked. */
export function takeFiles<T>(files: T[], alreadyThere: number): { take: T[]; dropped: number } {
  const room = Math.max(0, MAX_GALLERY_PHOTOS - alreadyThere);
  return { take: files.slice(0, room), dropped: Math.max(0, files.length - room) };
}

export function movePhoto<T>(list: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list;
  const next = list.slice();
  const [it] = next.splice(from, 1);
  next.splice(to, 0, it);
  return next;
}

/**
 * Uploads finish in any order, but photos must show in the order they were
 * picked. `orders` remembers the pick order of photos uploaded this session;
 * photos without one were already there and stay in front.
 */
export function insertOrdered(photos: GalleryPhoto[], photo: GalleryPhoto, order: number, orders: Map<string, number>): GalleryPhoto[] {
  if (photos.length >= MAX_GALLERY_PHOTOS || photos.some((p) => p.path === photo.path)) return photos;
  let at = photos.length;
  for (let i = 0; i < photos.length; i++) {
    const o = orders.get(photos[i].path);
    if (o !== undefined && o > order) { at = i; break; }
  }
  const next = photos.slice();
  next.splice(at, 0, photo);
  return next;
}

/** Every gallery photo path mentioned anywhere in a document, row or HTML string. */
export function collectGalleryPaths(value: unknown): string[] {
  const text = typeof value === "string" ? value : JSON.stringify(value ?? "");
  return Array.from(new Set(text.match(PATH_RE) ?? []));
}

/** The line under a swipe row: this photo's caption (or the gallery's), then "1 of 4". */
export function rowCaption(photos: GalleryPhoto[], active: number, galleryCaption: string): string {
  const cap = (photos[active]?.caption || galleryCaption || "").trim();
  const count = photos.length > 1 ? `${Math.min(active, photos.length - 1) + 1} of ${photos.length}` : "";
  return [cap, count].filter(Boolean).join(" · ");
}

export function isImageFile(file: { type: string; name: string }): boolean {
  return file.type.startsWith("image/") || /\.(heic|heif)$/i.test(file.name);
}

/** A single picture is stored as picked only when every browser can show it and it is small; otherwise it is converted and shrunk first. */
export const KEEP_ORIGINAL_MAX_BYTES = 2 * 1024 * 1024;
export function isHeicFile(file: { type: string; name: string }): boolean {
  return /heic|heif/i.test(file.type) || /\.(heic|heif)$/i.test(file.name);
}
export function keepOriginalImage(file: { type: string; name: string; size: number }): boolean {
  if (isHeicFile(file)) return false;
  if (file.type === "image/gif" || file.type === "image/svg+xml") return true; // shrinking would freeze or blur these
  return /^image\/(jpeg|png|webp)$/.test(file.type) && file.size <= KEEP_ORIGINAL_MAX_BYTES;
}
