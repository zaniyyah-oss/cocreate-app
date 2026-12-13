/**
 * Photo gallery block for the shared editor: up to five photos kept in a
 * private bucket. The document stores storage paths only; every surface that
 * renders `WorkspaceEditor` (editable or not) shows the same block.
 */
import { Node, mergeAttributes, type Editor } from "@tiptap/core";
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from "@tiptap/react";
import type { Node as PMNode } from "@tiptap/pm/model";
import { Selection } from "@tiptap/pm/state";
import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { DeleteConfirmModal } from "@/components/DeleteConfirmModal";
import { MAX_GALLERY_PHOTOS, insertOrdered, isImageFile, movePhoto, normalizePhotos, rowCaption, takeFiles, type GalleryPhoto } from "@/lib/gallery";
import {
  canUploadPhotos, dismissGalleryUploads, dismissUpload, ensureLinks, getPending, nextRefreshIn, photoUrl, retryUpload,
  schedulePhotoCleanup, sessionOrder, startUploads, subscribeLinks, subscribePending, type PendingUpload,
} from "@/lib/gallery-storage";

const NAME = "photoGallery";

function parseJson(raw: string | null): unknown {
  if (!raw) return [];
  try { return JSON.parse(raw); } catch { return []; }
}

function pathsIn(doc: PMNode): Set<string> {
  const out = new Set<string>();
  doc.descendants((node) => {
    if (node.type.name === NAME) {
      for (const p of normalizePhotos(node.attrs.photos)) out.add(p.path);
      return false;
    }
    return !node.isTextblock;
  });
  return out;
}

/** Change one gallery (found by its id) from outside its view, e.g. when an upload lands. */
function setGalleryAttrs(editor: Editor, id: string, change: (attrs: Record<string, any>) => Record<string, any> | null): boolean {
  if (editor.isDestroyed) return false;
  let found = false;
  const { state, view } = editor;
  state.doc.descendants((node, pos) => {
    if (found) return false;
    if (node.type.name === NAME && node.attrs.id === id) {
      found = true;
      const next = change(node.attrs);
      if (next) view.dispatch(state.tr.setNodeMarkup(pos, undefined, next).setMeta("addToHistory", false));
      return false;
    }
    return !node.isTextblock;
  });
  return found;
}

/** A brief message at the bottom of the screen (the signed-in app has no toast host). */
function flash(message: string) {
  if (typeof document === "undefined") return;
  const el = document.createElement("div");
  el.className = "pg-flash";
  el.setAttribute("role", "status");
  el.textContent = message;
  document.body.appendChild(el);
  window.setTimeout(() => el.remove(), 4200);
}

function uploadInto(editor: Editor, id: string, files: File[]) {
  startUploads(id, files, (photo, order) => {
    let added = false;
    const found = setGalleryAttrs(editor, id, (attrs) => {
      const before = normalizePhotos(attrs.photos);
      const after = insertOrdered(before, photo, order, sessionOrder);
      added = after !== before;
      return added ? { ...attrs, photos: after } : null;
    });
    return found && added;
  });
}

/** Insert a new gallery at the cursor and start uploading the picked photos into it. */
export async function insertGallery(editor: Editor, picked: File[]) {
  const images = picked.filter(isImageFile);
  if (!images.length) return;
  if (!(await canUploadPhotos())) { flash("Create a free account to add photos."); return; }
  const { take, dropped } = takeFiles(images, 0);
  const id = crypto.randomUUID();
  editor.chain().focus().insertContent({ type: NAME, attrs: { id, photos: [] } })
    // Leave the caret in the text after the gallery, so typing never replaces it.
    .command(({ tr, dispatch }) => {
      let end = -1;
      tr.doc.descendants((node, pos) => {
        if (end >= 0) return false;
        if (node.type.name === NAME && node.attrs.id === id) { end = pos + node.nodeSize; return false; }
        return !node.isTextblock;
      });
      if (end < 0) return true;
      if (dispatch) {
        const $end = tr.doc.resolve(end);
        if (!$end.nodeAfter) tr.insert(end, tr.doc.type.schema.nodes.paragraph.create());
        tr.setSelection(Selection.near(tr.doc.resolve(end), 1)).scrollIntoView();
      }
      return true;
    })
    .run();
  uploadInto(editor, id, take);
  if (dropped) flash(`A gallery holds up to ${MAX_GALLERY_PHOTOS} photos, so the first ${MAX_GALLERY_PHOTOS} were added.`);
}

export const PhotoGallery = Node.create({
  name: NAME,
  group: "block",
  atom: true,
  selectable: true,
  draggable: false,

  addAttributes() {
    return {
      id: { default: null, parseHTML: (el) => el.getAttribute("data-gallery-id"), renderHTML: (a) => (a.id ? { "data-gallery-id": a.id } : {}) },
      photos: {
        default: [],
        parseHTML: (el) => normalizePhotos(parseJson(el.getAttribute("data-photos"))),
        renderHTML: (a) => ({ "data-photos": JSON.stringify(normalizePhotos(a.photos)) }),
      },
      caption: { default: "", parseHTML: (el) => el.getAttribute("data-caption") ?? "", renderHTML: (a) => (a.caption ? { "data-caption": a.caption } : {}) },
      grid: { default: false, parseHTML: (el) => el.getAttribute("data-grid") === "true", renderHTML: (a) => (a.grid ? { "data-grid": "true" } : {}) },
    };
  },

  parseHTML() { return [{ tag: "div[data-photo-gallery]" }]; },
  renderHTML({ HTMLAttributes }) { return ["div", mergeAttributes(HTMLAttributes, { "data-photo-gallery": "" })]; },
  addNodeView() { return ReactNodeViewRenderer(GalleryView); },

  // Photos that leave the document (removed, gallery deleted, cut) lose their
  // file once nothing else uses it; an undo or paste within the wait keeps it.
  onTransaction({ transaction, editor }) {
    if (!transaction.docChanged) return;
    const before = pathsIn(transaction.before);
    if (!before.size) return;
    const after = pathsIn(transaction.doc);
    const gone = Array.from(before).filter((p) => !after.has(p));
    if (gone.length) schedulePhotoCleanup(gone, (p) => !editor.isDestroyed && pathsIn(editor.state.doc).has(p));
  },
});

/* ---------- hooks ---------- */

function useEditable(editor: Editor): boolean {
  const [on, setOn] = useState(editor.isEditable);
  useEffect(() => {
    const sync = () => setOn(editor.isEditable);
    sync();
    editor.on("update", sync);
    editor.on("transaction", sync);
    return () => { editor.off("update", sync); editor.off("transaction", sync); };
  }, [editor]);
  return on;
}

function usePhotoUrls(paths: string[]) {
  const key = paths.join("|");
  const [, bump] = useReducer((n: number) => n + 1, 0);
  useEffect(() => subscribeLinks(bump), []);
  useEffect(() => {
    if (!paths.length) return;
    let timer: number | undefined;
    let dead = false;
    const go = async () => {
      await ensureLinks(paths);
      if (dead) return;
      const wait = nextRefreshIn(paths) ?? (paths.some((p) => photoUrl(p) === undefined) ? 15000 : null);
      if (wait !== null) timer = window.setTimeout(go, wait);
    };
    void go();
    return () => { dead = true; if (timer) window.clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function Photo({ path, alt }: { path: string; alt: string }) {
  const url = photoUrl(path);
  if (url === null) return <span className="pg-gone">Photo unavailable</span>;
  if (!url) return <span className="pg-load" aria-label="Loading photo" />;
  return <img src={url} alt={alt} draggable={false} decoding="async" />;
}

/* ---------- the block ---------- */

function GalleryView({ node, editor, updateAttributes, deleteNode, selected }: NodeViewProps) {
  const id = (node.attrs.id as string | null) ?? "";
  const photos = normalizePhotos(node.attrs.photos);
  const caption = String(node.attrs.caption ?? "");
  const grid = Boolean(node.attrs.grid);
  const editable = useEditable(editor);
  const pendingAll = useSyncExternalStore(subscribePending, () => getPending(id), () => getPending(null));
  const pending = editable ? pendingAll : [];
  usePhotoUrls(photos.map((p) => p.path));

  const [active, setActive] = useState(0);
  const [viewer, setViewer] = useState<number | null>(null);
  const [sheet, setSheet] = useState<null | { top: number; right: number } | "sheet">(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const total = photos.length + pending.length;
  const shown = Math.min(MAX_GALLERY_PHOTOS, total);

  const onScroll = () => {
    const el = trackRef.current;
    const first = el?.firstElementChild as HTMLElement | null;
    if (!el || !first) return;
    const step = first.offsetWidth + 7;
    setActive(Math.max(0, Math.min(total - 1, Math.round(el.scrollLeft / step))));
  };
  useEffect(() => { if (active > Math.max(0, total - 1)) setActive(Math.max(0, total - 1)); }, [active, total]);

  const addFiles = (list: FileList | null) => {
    const files = Array.from(list ?? []).filter(isImageFile);
    if (!files.length || !id) return;
    void (async () => {
      if (!(await canUploadPhotos())) { flash("Create a free account to add photos."); return; }
      const { take, dropped } = takeFiles(files, photos.length + pendingAll.length);
      if (take.length) uploadInto(editor, id, take);
      if (dropped) flash(`A gallery holds up to ${MAX_GALLERY_PHOTOS} photos.`);
    })();
  };

  const openSheet = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (window.matchMedia("(min-width: 900px)").matches) {
      const r = e.currentTarget.getBoundingClientRect();
      const top = Math.max(12, Math.min(r.bottom + 8, window.innerHeight - 420));
      setSheet({ top, right: Math.max(12, window.innerWidth - r.right) });
    } else setSheet("sheet");
  };

  const fileInput = (
    <input ref={fileRef} type="file" accept="image/*,.heic,.heif" multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
  );

  if (total === 0) {
    // Nothing to show: readers see nothing; while editing, offer to add photos.
    if (!editable) return <NodeViewWrapper className="pg empty" contentEditable={false} />;
    return (
      <NodeViewWrapper className={`pg empty edit${selected ? " sel" : ""}`} contentEditable={false}>
        <div className="pg-emptyrow">
          <button type="button" className="pg-addfirst" onClick={() => fileRef.current?.click()}>+ Add photos</button>
          <button type="button" className="pg-x" aria-label="Remove empty gallery" onClick={() => deleteNode()}>✕</button>
        </div>
        {fileInput}
      </NodeViewWrapper>
    );
  }

  const line = rowCaption(photos, Math.min(active, Math.max(0, photos.length - 1)), caption);
  const gridLine = (caption || (photos.length === 1 ? photos[0].caption ?? "" : "")).trim();

  return (
    <NodeViewWrapper className={`pg n${shown}${grid ? " as-grid" : ""}${selected ? " sel" : ""}`} contentEditable={false} data-gallery-count={shown}>
      <div className="pg-box">
        <div className="pg-track" ref={trackRef} onScroll={onScroll}>
          {photos.map((p, i) => (
            <button type="button" className="pg-tile" key={p.path} onClick={() => setViewer(i)} aria-label={`Open photo ${i + 1} of ${photos.length}`}>
              <Photo path={p.path} alt={p.caption || `Photo ${i + 1} of ${photos.length}`} />
            </button>
          ))}
          {pending.map((u) => <PendingTile key={u.key} u={u} />)}
        </div>
        {editable && (
          <button type="button" className="pg-more" aria-label="Gallery options" aria-haspopup="dialog" onClick={openSheet}><i /><i /><i /></button>
        )}
      </div>
      {total > 1 && (
        <div className="pg-dots" aria-hidden="true">
          {Array.from({ length: total }, (_, i) => <span key={i} className={i === active ? "on" : ""} />)}
        </div>
      )}
      {line && <p className="pg-cap row">{line}</p>}
      {gridLine && <p className="pg-cap all">{gridLine}</p>}
      {fileInput}
      {viewer !== null && photos.length > 0 && (
        <Viewer photos={photos} caption={caption} start={Math.min(viewer, photos.length - 1)} onClose={() => setViewer(null)} />
      )}
      {sheet && editable && (
        <GallerySheet
          anchor={sheet === "sheet" ? null : sheet}
          photos={photos}
          pending={pending}
          caption={caption}
          grid={grid}
          onClose={() => setSheet(null)}
          onPhotos={(next) => { if (next.length === 0 && pending.length === 0) { setSheet(null); deleteNode(); } else updateAttributes({ photos: next }); }}
          onCaption={(v) => updateAttributes({ caption: v })}
          onGrid={(v) => updateAttributes({ grid: v })}
          onAdd={() => fileRef.current?.click()}
          onDelete={() => { setSheet(null); dismissGalleryUploads(id); deleteNode(); }}
        />
      )}
    </NodeViewWrapper>
  );
}

function PendingTile({ u, small = false }: { u: PendingUpload; small?: boolean }) {
  const pct = Math.round(u.progress * 100);
  return (
    <div className={`pg-tile pend${u.error ? " err" : ""}`} data-pending={u.key}>
      <img src={u.preview} alt="" draggable={false} />
      <div className="pg-up" role="status" aria-label={u.error ? "Upload failed" : `Uploading, ${pct}%`}>
        {u.error ? (
          <>
            {!small && <span className="pg-up-msg">Couldn't upload</span>}
            <button type="button" className="pg-retry" onClick={() => retryUpload(u.key)}>Retry</button>
            {!small && <button type="button" className="pg-skip" onClick={() => dismissUpload(u.key)}>Remove</button>}
          </>
        ) : (
          <>
            <span className="pg-bar"><span style={{ width: `${Math.max(4, pct)}%` }} /></span>
            {!small && <span className="pg-up-msg">{pct}%</span>}
          </>
        )}
      </div>
    </div>
  );
}

/* ---------- full-screen viewer ---------- */

function Viewer({ photos, caption, start, onClose }: { photos: GalleryPhoto[]; caption: string; start: number; onClose: () => void }) {
  const [idx, setIdx] = useState(start);
  const trackRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const idxRef = useRef(idx);
  idxRef.current = idx;

  const go = useCallback((to: number, instant = false) => {
    const el = trackRef.current;
    if (!el) return;
    const i = Math.max(0, Math.min(photos.length - 1, to));
    el.scrollTo({ left: i * el.clientWidth, behavior: instant || reducedMotion() ? "auto" : "smooth" });
    setIdx(i);
  }, [photos.length]);

  useLayoutEffect(() => { go(start, true); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const prevFocus = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onClose(); }
      else if (e.key === "ArrowRight") { e.preventDefault(); go(idxRef.current + 1); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); go(idxRef.current - 1); }
    };
    const onResize = () => go(idxRef.current, true);
    document.addEventListener("keydown", onKey, true);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      window.removeEventListener("resize", onResize);
      document.documentElement.style.overflow = prevOverflow;
      prevFocus?.focus?.({ preventScroll: true });
    };
  }, [go, onClose]);

  const onScroll = () => {
    const el = trackRef.current;
    if (!el || !el.clientWidth) return;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    if (i !== idxRef.current) setIdx(Math.max(0, Math.min(photos.length - 1, i)));
  };

  const cap = (photos[idx]?.caption || caption || "").trim();
  return createPortal(
    <div className="pgv" role="dialog" aria-modal="true" aria-label={`Photo ${idx + 1} of ${photos.length}`}>
      <div className="pgv-top">
        <span className="pgv-count">{idx + 1} / {photos.length}</span>
        <button ref={closeRef} type="button" className="pgv-x" aria-label="Close" onClick={onClose}>✕</button>
      </div>
      <div className="pgv-track" ref={trackRef} onScroll={onScroll}>
        {photos.map((p, i) => (
          <div className="pgv-slide" key={p.path} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
            <Photo path={p.path} alt={p.caption || `Photo ${i + 1} of ${photos.length}`} />
          </div>
        ))}
      </div>
      {photos.length > 1 && (
        <>
          <button type="button" className="pgv-nav prev" aria-label="Previous photo" disabled={idx === 0} onClick={() => go(idx - 1)}>‹</button>
          <button type="button" className="pgv-nav next" aria-label="Next photo" disabled={idx === photos.length - 1} onClick={() => go(idx + 1)}>›</button>
        </>
      )}
      <div className="pgv-foot">
        <p className="pgv-cap">{cap || "\u00a0"}</p>
        {photos.length > 1 && (
          <div className="pgv-dots" aria-hidden="true">{photos.map((p, i) => <span key={p.path} className={i === idx ? "on" : ""} />)}</div>
        )}
      </div>
    </div>,
    document.body,
  );
}

/* ---------- the ••• sheet ---------- */

function GallerySheet({ anchor, photos, pending, caption, grid, onClose, onPhotos, onCaption, onGrid, onAdd, onDelete }: {
  anchor: { top: number; right: number } | null;
  photos: GalleryPhoto[];
  pending: PendingUpload[];
  caption: string;
  grid: boolean;
  onClose: () => void;
  onPhotos: (next: GalleryPhoto[]) => void;
  onCaption: (v: string) => void;
  onGrid: (v: boolean) => void;
  onAdd: () => void;
  onDelete: () => void;
}) {
  const [captions, setCaptions] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [order, setOrder] = useState<GalleryPhoto[] | null>(null);
  const drag = useRef<{ path: string } | null>(null);
  const orderRef = useRef<GalleryPhoto[] | null>(null);
  orderRef.current = order;
  const list = order ?? photos;
  const count = photos.length + pending.length;
  const room = MAX_GALLERY_PHOTOS - count;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !confirm) onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, confirm]);

  const moveTo = (path: string, to: number) => {
    const cur = orderRef.current ?? photos;
    const from = cur.findIndex((p) => p.path === path);
    if (from < 0 || from === to) return;
    setOrder(movePhoto(cur, from, to));
  };
  const onDown = (e: React.PointerEvent<HTMLDivElement>, path: string) => {
    if ((e.target as HTMLElement).closest("button")) return;
    drag.current = { path };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    const under = document.elementsFromPoint(e.clientX, e.clientY).find((el) => (el as HTMLElement).dataset?.pgThumb !== undefined) as HTMLElement | undefined;
    if (!under) return;
    const to = Number(under.dataset.pgThumb);
    if (Number.isFinite(to)) moveTo(drag.current.path, to);
  };
  const onUp = () => {
    if (!drag.current) return;
    drag.current = null;
    const next = orderRef.current;
    setOrder(null);
    if (next && next.some((p, i) => p.path !== photos[i]?.path)) onPhotos(next);
  };
  const onThumbKey = (e: React.KeyboardEvent, i: number) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const to = i + (e.key === "ArrowRight" ? 1 : -1);
    if (to < 0 || to >= photos.length) return;
    onPhotos(movePhoto(photos, i, to));
  };
  const setPhotoCaption = (path: string, v: string) => {
    onPhotos(photos.map((p) => {
      if (p.path !== path) return p;
      const { caption: _old, ...rest } = p;
      return v.trim() ? { ...rest, caption: v } : rest;
    }));
  };

  return createPortal(
    <>
      <div className={`pg-sheet-bg${anchor ? " pop" : ""}`} onClick={onClose} />
      {/* The confirmation shares the sheet's layer, so the sheet steps aside while it asks. */}
      <div className={`pg-sheet${anchor ? " pop" : ""}`} hidden={confirm} style={anchor ? { top: anchor.top, right: anchor.right } : undefined} role="dialog" aria-modal="true" aria-label="Gallery options">
        <div className="pg-sheet-head">
          <h3>Gallery · {count} {count === 1 ? "photo" : "photos"}</h3>
          <button type="button" className="pg-sheet-x" aria-label="Close" onClick={onClose}>✕</button>
        </div>
        <div className="pg-thumbs" role="list" aria-label="Photos. Drag, or use the arrow keys, to reorder.">
          {list.map((p, i) => (
            <div
              key={p.path}
              role="listitem"
              tabIndex={0}
              className={`pg-thumb${drag.current?.path === p.path ? " drag" : ""}`}
              data-pg-thumb={i}
              aria-label={`Photo ${i + 1} of ${list.length}`}
              onPointerDown={(e) => onDown(e, p.path)}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
              onKeyDown={(e) => onThumbKey(e, i)}
            >
              <Photo path={p.path} alt="" />
              <button type="button" className="pg-thumb-x" aria-label={`Remove photo ${i + 1}`} onClick={() => onPhotos(photos.filter((x) => x.path !== p.path))}>✕</button>
            </div>
          ))}
          {pending.map((u) => <div className="pg-thumb" key={u.key}><PendingTile u={u} small /></div>)}
          {room > 0 && <button type="button" className="pg-thumb add" aria-label="Add photos" onClick={onAdd}>+</button>}
        </div>
        <p className="pg-hint">{photos.length > 1 ? "Drag to reorder." : ""}{room > 0 ? ` You can add ${room} more.` : ` ${MAX_GALLERY_PHOTOS} is the most a gallery holds.`}</p>

        <button type="button" className="pg-row" aria-expanded={captions} onClick={() => setCaptions((v) => !v)}>
          <span className="t">Edit captions</span><span className="sub">{captions ? "Done" : ""}</span>
        </button>
        {captions && (
          <div className="pg-caps">
            <label className="pg-capline">
              <span className="pg-capkey">All</span>
              <input type="text" maxLength={140} value={caption} placeholder="Caption for the whole gallery" onChange={(e) => onCaption(e.target.value)} />
            </label>
            {photos.map((p, i) => (
              <label className="pg-capline" key={p.path}>
                <span className="pg-capthumb"><Photo path={p.path} alt="" /></span>
                <input type="text" maxLength={140} value={p.caption ?? ""} placeholder={`Caption for photo ${i + 1}`} aria-label={`Caption for photo ${i + 1}`} onChange={(e) => setPhotoCaption(p.path, e.target.value)} />
              </label>
            ))}
          </div>
        )}
        <button type="button" className="pg-row" role="switch" aria-checked={grid} onClick={() => onGrid(!grid)}>
          <span className="t">{grid ? "Show as a swipe row instead" : "Show as a grid instead"}</span>
          <span className="sub">on phones</span>
        </button>
        <button type="button" className="pg-row del" onClick={() => setConfirm(true)}><span className="t">Delete gallery</span></button>
      </div>
      <DeleteConfirmModal
        open={confirm}
        title="Delete this gallery?"
        message={`${count === 1 ? "This photo" : `All ${count} photos`} will be removed from this note. This can't be undone.`}
        onCancel={() => setConfirm(false)}
        onConfirm={() => { setConfirm(false); onDelete(); }}
      />
    </>,
    document.body,
  );
}
