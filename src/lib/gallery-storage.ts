/**
 * Browser-side storage for gallery photos: shrink before upload, upload with
 * progress, hand out short-lived signed links, and remove files nothing uses.
 * Documents only ever store the storage path, never a link.
 */
import { supabase } from "@/integrations/supabase/client";
import { MAX_GALLERY_PHOTOS, collectGalleryPaths, isHeicFile, keepOriginalImage, photoPath, type GalleryPhoto } from "./gallery";

export const PHOTO_BUCKET = "note-photos";
const LONG_EDGE = 2000;
const QUALITY = 0.82;
const LINK_TTL = 60 * 60; // seconds
const REFRESH_EARLY = 5 * 60 * 1000; // ms

/* ---------- shrink ---------- */

type Drawable = { source: CanvasImageSource; width: number; height: number; done: () => void };

async function decode(blob: Blob): Promise<Drawable> {
  if (typeof createImageBitmap === "function") {
    try {
      const bmp = await createImageBitmap(blob, { imageOrientation: "from-image" });
      return { source: bmp, width: bmp.width, height: bmp.height, done: () => bmp.close() };
    } catch { /* fall through to <img> */ }
  }
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.decoding = "async";
    await new Promise<void>((ok, bad) => { img.onload = () => ok(); img.onerror = () => bad(new Error("decode")); img.src = url; });
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, done: () => URL.revokeObjectURL(url) };
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e;
  }
}

const isHeic = isHeicFile;

/** Max 2000px on the long edge, JPEG at ~0.82. HEIC is converted when the browser cannot read it. */
export async function prepareImage(file: File): Promise<{ blob: Blob; width: number; height: number }> {
  let d: Drawable;
  try {
    d = await decode(file);
  } catch (e) {
    if (!isHeic(file)) throw new Error("This file isn't a photo this browser can read.");
    const { default: heic2any } = await import("heic2any");
    const out = await heic2any({ blob: file, toType: "image/jpeg", quality: 0.92 });
    d = await decode(Array.isArray(out) ? out[0] : out);
  }
  try {
    const scale = Math.min(1, LONG_EDGE / Math.max(d.width, d.height));
    const width = Math.max(1, Math.round(d.width * scale));
    const height = Math.max(1, Math.round(d.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Couldn't prepare this photo.");
    ctx.fillStyle = "#fff"; // transparent PNGs become white, not black
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(d.source, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", QUALITY));
    if (!blob) throw new Error("Couldn't prepare this photo.");
    return { blob, width, height };
  } finally {
    d.done();
  }
}

/**
 * What to send for one picture outside a gallery. By default iPhone (HEIC) and
 * large photos are converted and shrunk; `heicOnly` leaves everything a browser
 * can already show untouched.
 */
export async function prepareSingleImage(file: File, opts: { heicOnly?: boolean } = {}): Promise<{ body: Blob; type: string; ext: string }> {
  const asIs = opts.heicOnly ? !isHeicFile(file) : keepOriginalImage(file);
  if (asIs) {
    const ext = (file.name.split(".").pop() || "png").toLowerCase().replace(/[^a-z0-9]/g, "") || "png";
    return { body: file, type: file.type || "image/png", ext };
  }
  return { body: (await prepareImage(file)).blob, type: "image/jpeg", ext: "jpg" };
}

/* ---------- upload (XHR, so each photo reports its own progress) ---------- */

async function sessionInfo(): Promise<{ userId: string; token: string } | null> {
  const { data } = await supabase.auth.getSession();
  const s = data.session;
  return s?.user?.id && s.access_token ? { userId: s.user.id, token: s.access_token } : null;
}

export async function canUploadPhotos(): Promise<boolean> {
  return (await sessionInfo()) !== null;
}

function putObject(path: string, blob: Blob, token: string, onProgress: (fraction: number) => void): Promise<void> {
  const base = import.meta.env.VITE_SUPABASE_URL as string;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;
  return new Promise((ok, bad) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${base}/storage/v1/object/${PHOTO_BUCKET}/${path}`);
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.setRequestHeader("apikey", key);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.setRequestHeader("cache-control", "max-age=31536000");
    xhr.setRequestHeader("Content-Type", "image/jpeg");
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded / e.total); };
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? ok() : bad(new Error(`Upload failed (${xhr.status})`)));
    xhr.onerror = () => bad(new Error("Upload failed. Check your connection."));
    xhr.send(blob);
  });
}

/* ---------- uploads in flight, per gallery ---------- */

export type PendingUpload = {
  key: string;
  galleryId: string;
  /** Position among the photos picked this session. */
  order: number;
  preview: string;
  /** 0–1 */
  progress: number;
  error?: string;
};

type Job = PendingUpload & { file: File; done: (photo: GalleryPhoto, order: number) => boolean };

const NONE: PendingUpload[] = [];
const jobs = new Map<string, Job>();
let byGallery = new Map<string, PendingUpload[]>();
const listeners = new Set<() => void>();
/** Pick order of photos uploaded this session, by storage path. */
export const sessionOrder = new Map<string, number>();
let counter = 0;

function publish() {
  const next = new Map<string, PendingUpload[]>();
  for (const j of jobs.values()) {
    const { file: _f, done: _d, ...view } = j;
    const list = next.get(j.galleryId) ?? [];
    list.push(view);
    next.set(j.galleryId, list);
  }
  for (const list of next.values()) list.sort((a, b) => a.order - b.order);
  byGallery = next;
  listeners.forEach((l) => l());
}

export function subscribePending(cb: () => void): () => void {
  listeners.add(cb);
  return () => { listeners.delete(cb); };
}
export function getPending(galleryId: string | null | undefined): PendingUpload[] {
  return (galleryId && byGallery.get(galleryId)) || NONE;
}

function patch(key: string, change: Partial<Job>) {
  const j = jobs.get(key);
  if (!j) return;
  jobs.set(key, { ...j, ...change });
  publish();
}
function drop(key: string) {
  const j = jobs.get(key);
  if (!j) return;
  URL.revokeObjectURL(j.preview);
  jobs.delete(key);
  publish();
}

async function run(key: string) {
  const job = jobs.get(key);
  if (!job) return;
  patch(key, { error: undefined, progress: 0.02 });
  try {
    const who = await sessionInfo();
    if (!who) throw new Error("Sign in to add photos.");
    const { blob, width, height } = await prepareImage(job.file);
    if (!jobs.has(key)) return; // dismissed while shrinking
    const path = photoPath(who.userId, crypto.randomUUID());
    await putObject(path, blob, who.token, (f) => patch(key, { progress: Math.max(0.02, f) }));
    sessionOrder.set(path, job.order);
    // Show the local copy until a signed link arrives.
    localLinks.set(path, URL.createObjectURL(blob));
    const kept = jobs.has(key) && job.done({ path, width, height }, job.order);
    if (!kept) void supabase.storage.from(PHOTO_BUCKET).remove([path]);
    const j = jobs.get(key);
    if (j) { URL.revokeObjectURL(j.preview); jobs.delete(key); publish(); }
  } catch (e) {
    patch(key, { error: e instanceof Error ? e.message : "Upload failed.", progress: 0 });
  }
}

/** Start uploading picked files into a gallery; `done` writes each finished photo into the document. */
export function startUploads(galleryId: string, files: File[], done: (photo: GalleryPhoto, order: number) => boolean) {
  const keys: string[] = [];
  for (const file of files.slice(0, MAX_GALLERY_PHOTOS)) {
    const key = crypto.randomUUID();
    jobs.set(key, { key, galleryId, order: ++counter, preview: URL.createObjectURL(file), progress: 0, file, done });
    keys.push(key);
  }
  publish();
  keys.forEach((k) => void run(k));
}
export function retryUpload(key: string) { void run(key); }
export function dismissUpload(key: string) { drop(key); }
export function dismissGalleryUploads(galleryId: string) {
  for (const j of Array.from(jobs.values())) if (j.galleryId === galleryId) drop(j.key);
}

/* ---------- signed links ---------- */

type Link = { url: string; exp: number; missing?: boolean };
const links = new Map<string, Link>();
const localLinks = new Map<string, string>();
const linkListeners = new Set<() => void>();
const inFlight = new Set<string>();

export function subscribeLinks(cb: () => void): () => void {
  linkListeners.add(cb);
  return () => { linkListeners.delete(cb); };
}

/** A usable address for this photo right now, if we have one. `null` means the file is gone. */
export function photoUrl(path: string): string | null | undefined {
  // A copy uploaded in this session is already on the device: use it, so the photo never blinks.
  const local = localLinks.get(path);
  if (local) return local;
  const l = links.get(path);
  if (l && l.exp > Date.now()) return l.missing ? null : l.url;
  return undefined;
}

/** When the soonest of these links should be renewed (ms from now), or null. */
export function nextRefreshIn(paths: string[]): number | null {
  let soonest: number | null = null;
  for (const p of paths) {
    const l = links.get(p);
    if (!l || l.missing) continue;
    const at = l.exp - REFRESH_EARLY - Date.now();
    if (soonest === null || at < soonest) soonest = at;
  }
  return soonest === null ? null : Math.max(1000, soonest);
}

/** Fetch signed links for any of these paths that have none or are about to expire. */
export async function ensureLinks(paths: string[]): Promise<void> {
  const now = Date.now();
  const need = Array.from(new Set(paths)).filter((p) => {
    if (inFlight.has(p)) return false;
    const l = links.get(p);
    if (!l) return true;
    if (l.missing) return l.exp <= now;
    return l.exp - REFRESH_EARLY <= now;
  });
  if (!need.length) return;
  need.forEach((p) => inFlight.add(p));
  try {
    const { data, error } = await supabase.storage.from(PHOTO_BUCKET).createSignedUrls(need, LINK_TTL);
    if (error || !data) return;
    const exp = Date.now() + LINK_TTL * 1000;
    data.forEach((row, i) => {
      const path = need[i];
      if (row.signedUrl) links.set(path, { url: row.signedUrl, exp });
      // Unknown file: don't ask again for a minute, and show "unavailable" unless we still hold a local copy.
      else if (!localLinks.has(path)) links.set(path, { url: "", exp: Date.now() + 60_000, missing: true });
    });
  } finally {
    need.forEach((p) => inFlight.delete(p));
    linkListeners.forEach((l) => l());
  }
}

/* ---------- clean-up ---------- */

/** Delete these files unless one of the person's notes, studies, entries or word studies still uses them. */
export async function removeUnusedPhotos(paths: string[]): Promise<void> {
  const list = Array.from(new Set(paths));
  if (!list.length) return;
  try {
    const { data, error } = await (supabase.rpc as any)("note_photo_paths_in_use", { _paths: list });
    if (error) return; // when unsure, keep the files
    const used = new Set<string>((data as string[] | null) ?? []);
    const gone = list.filter((p) => !used.has(p));
    if (!gone.length) return;
    await supabase.storage.from(PHOTO_BUCKET).remove(gone);
    gone.forEach((p) => { links.delete(p); const u = localLinks.get(p); if (u) { URL.revokeObjectURL(u); localLinks.delete(p); } });
  } catch { /* keep the files */ }
}

/**
 * Photos just taken out of a document. Wait two minutes, so the document has
 * saved and an undo or a cut-and-paste into another note has had time to land,
 * then delete the files that nothing uses any more.
 */
export function schedulePhotoCleanup(paths: string[], stillInOpenDoc: (path: string) => boolean, delayMs = 120_000) {
  if (!paths.length || typeof window === "undefined") return;
  window.setTimeout(() => { void removeUnusedPhotos(paths.filter((p) => !stillInOpenDoc(p))); }, delayMs);
}

/** Before deleting a whole note or study: the gallery photos it holds. Call `removeUnusedPhotos` with them afterwards. */
export async function galleryPathsOfItem(itemId: string): Promise<string[]> {
  try {
    const { data } = await supabase.from("workspace_items" as any).select("body,pages").eq("id", itemId).maybeSingle();
    return collectGalleryPaths(data);
  } catch {
    return [];
  }
}
