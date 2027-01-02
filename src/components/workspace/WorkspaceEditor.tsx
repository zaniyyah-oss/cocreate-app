import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { isPickableColor } from "@/lib/brand-palette";
import { useEditor, EditorContent, type Editor } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import { createPortal } from "react-dom";
import { Annotation, type AnnoKind } from "./annotation-mark";
import { AnnotationLayer } from "./DocAnnotations";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import { Table } from "@tiptap/extension-table";
import { TableRow } from "@tiptap/extension-table-row";
import { TableCell } from "@tiptap/extension-table-cell";
import { TableHeader } from "@tiptap/extension-table-header";
import { Highlight } from "@tiptap/extension-highlight";
import { TextStyle } from "@tiptap/extension-text-style";
import { Color } from "@tiptap/extension-color";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { fetchOgPreview } from "@/lib/og-preview.functions";
import { LinkCard } from "./link-card-node";
import { Indent, indentSmart, outdentSmart } from "./indent-extension";
import { DEFAULT_QUOTE_LINE_COLOR, QuoteStyle, safeQuoteLineColor } from "./quote-style";
import { Callout } from "./callout-node";
import { PhotoGallery, insertGallery } from "./gallery-node";
import { isImageFile } from "@/lib/gallery";
import { TaskList, TaskItem } from "@tiptap/extension-list";
import { Extension } from "@tiptap/core";

/** Ask this editor's toolbar to run a UI action (open Insert menu, pick an image, add a link). */
function editorCmd(dom: HTMLElement, cmd: string) {
  dom.dispatchEvent(new CustomEvent("cc:editor-cmd", { detail: cmd }));
}

const InsertShortcuts = Extension.create({
  name: "insertShortcuts",
  addKeyboardShortcuts() {
    return {
      "Mod-Alt-t": () => this.editor.chain().focus().turnIntoToggle().run(),
      "Mod-Alt-c": () => this.editor.chain().focus().toggleCallout().run(),
      "Mod-Alt-b": () => this.editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(),
      "Mod-Alt-i": () => { editorCmd(this.editor.view.dom, "image"); return true; },
      "Mod-k": () => { editorCmd(this.editor.view.dom, "link"); return true; },
      "\\": () => { editorCmd(this.editor.view.dom, "insert"); return true; },
    };
  },
});
import { ToggleBlock } from "./toggle-node";
import { WORKSPACE_EDITOR_CSS } from "./editor-css";
import { formattingBarPosition, showSelectionFormatting } from "./mobile-formatting";

/** Inject the shared note styling once, so every surface renders notes alike. */
function useWorkspaceEditorCss() {
  useEffect(() => {
    if (typeof document === "undefined") return;
    if (document.getElementById("ws-editor-css")) return;
    const tag = document.createElement("style");
    tag.id = "ws-editor-css";
    tag.textContent = WORKSPACE_EDITOR_CSS;
    document.head.appendChild(tag);
  }, []);
}

const cellBgAttr = {
  default: null,
  parseHTML: (el: HTMLElement) => el.getAttribute("data-bg") || el.style.backgroundColor || null,
  renderHTML: (a: { background?: string | null }) =>
    a.background ? { "data-bg": a.background, style: `background-color:${a.background}` } : {},
};

// Cell fill colors: grey + highlighter colors + callout tones.
const CELL_COLORS = [
  { name: "None", value: "" },
  { name: "Grey", value: "#ECEAE4" },
  { name: "Yellow", value: "#FDE68A" },
  { name: "Lime", value: "#DCE07A" },
  { name: "Peach", value: "#FFD3B6" },
  { name: "Blush", value: "#F4C2CD" },
  { name: "Sky", value: "#C7D8F5" },
  { name: "Mint", value: "#BEE3D4" },
  { name: "Amber callout", value: "#FFF4D6" },
  { name: "Teal callout", value: "#E4F1EE" },
  { name: "Blush callout", value: "#FBE3E9" },
  { name: "Lime callout", value: "#F2F4C7" },
];

/** Paint every cell in the cursor's row or column. */
function colorTableLine(editor: Editor, which: "row" | "col", color: string) {
  const { state } = editor;
  const $from = state.selection.$from;
  let tableDepth = -1;
  for (let d = $from.depth; d > 0; d--) if ($from.node(d).type.name === "table") { tableDepth = d; break; }
  if (tableDepth < 0) return;
  const table = $from.node(tableDepth);
  const tableStart = $from.start(tableDepth);
  const rowIdx = $from.index(tableDepth);
  const colIdx = $from.index(tableDepth + 1);
  const tr = state.tr;
  table.forEach((row, rowOff, r) => {
    row.forEach((cell, cellOff, c) => {
      if ((which === "row" && r === rowIdx) || (which === "col" && c === colIdx)) {
        tr.setNodeMarkup(tableStart + rowOff + 1 + cellOff, undefined, { ...cell.attrs, background: color || null });
      }
    });
  });
  editor.view.dispatch(tr);
  editor.commands.focus();
}

const URL_RE = /^https?:\/\/[^\s]+$/i;

// Curated palette for text color + highlight. Cream palette-friendly.
const TEXT_COLORS = [
  { name: "Default", value: "" },
  { name: "Navy", value: "#181A4D" },
  { name: "Fire", value: "#FF340C" },
  { name: "Teal", value: "#0F4A42" },
  { name: "Burgundy", value: "#441B07" },
  { name: "Amber", value: "#B87500" },
  { name: "Muted", value: "#B0B0B0" },
];
const HIGHLIGHT_COLORS = [
  { name: "None", value: "" },
  { name: "Yellow", value: "#FDE68A" },
  { name: "Lime", value: "#DCE07A" },
  { name: "Peach", value: "#FFD3B6" },
  { name: "Blush", value: "#F4C2CD" },
  { name: "Sky", value: "#C7D8F5" },
  { name: "Mint", value: "#BEE3D4" },
];
const QUOTE_LINE_COLORS = [
  { name: "Yellow", value: DEFAULT_QUOTE_LINE_COLOR },
  { name: "Navy", value: "#181A4D" },
  { name: "Teal", value: "#0F4A42" },
  { name: "Blush", value: "#E990A2" },
  { name: "Sky", value: "#8EC0EE" },
  { name: "Olive", value: "#C9D18A" },
];

// macOS vs everywhere else — used only for tooltip labels.
const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent);
const mod = isMac ? "⌘" : "Ctrl";
const alt = isMac ? "⌥" : "Alt";
const shift = isMac ? "⇧" : "Shift";

export type WorkspaceEditorHandle = {
  getJSON: () => any;
  getText: () => string;
};

export function WorkspaceEditor({
  userId,
  initialJSON,
  onChange,
  onBlur,
  ignoreExternalUpdates = false,
  placeholder,
  editable = true,
  hideToolbarUntilFocused = false,
  onEditorReady,
  annotationItemId,
  otherPageAnnotationIds,
  dailyCard = false,
}: {
  dailyCard?: boolean;
  /** Workspace document id: turns on margin notes for this editor. */
  annotationItemId?: string;
  otherPageAnnotationIds?: Set<string>;
  userId: string;
  initialJSON: any;
  onChange: (json: any, text: string, html: string) => void;
  onBlur?: () => void;
  ignoreExternalUpdates?: boolean;
  placeholder?: string;
  editable?: boolean;
  /** Keep the formatting bar hidden until the caret is inside the text. */
  hideToolbarUntilFocused?: boolean;
  /** Hands the live editor back so an outside affordance can place the caret. */
  onEditorReady?: (editor: Editor) => void;
}) {
  useWorkspaceEditorCss();

  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const onBlurRef = useRef(onBlur);
  onBlurRef.current = onBlur;

  const editorRef = useRef<Editor | null>(null);

  const editor = useEditor({

    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] } }),
      Image.configure({ inline: false, allowBase64: false, HTMLAttributes: { class: "ws-img" } }),
      Link.configure({ openOnClick: false, autolink: true, HTMLAttributes: { class: "ws-link" } }),
      LinkCard,
      Placeholder.configure({ placeholder: placeholder ?? "Write, paste a link, or drop in an image…" }),
      Indent,
      QuoteStyle,
      Table.configure({ resizable: true, renderWrapper: true, cellMinWidth: 60, HTMLAttributes: { class: "ws-table" } }),
      TableRow,
      TableHeader.extend({ addAttributes() { return { ...this.parent?.(), background: cellBgAttr }; } }),
      TableCell.extend({ addAttributes() { return { ...this.parent?.(), background: cellBgAttr }; } }),
      Highlight.configure({ multicolor: true }),
      TextStyle,
      Color,
      Callout,
      ToggleBlock,
      TaskList.configure({ HTMLAttributes: { class: "ws-tasklist" } }),
      TaskItem.configure({ nested: true }),
      PhotoGallery,
      InsertShortcuts,
      Annotation,
    ],
    content: initialJSON && Object.keys(initialJSON).length ? initialJSON : undefined,
    editorProps: {
      attributes: { class: "ws-editor-content" },
      handleKeyDown(view, event) {
        // Cmd/Ctrl + Shift + Backspace removes the whole table.
        if ((event.metaKey || event.ctrlKey) && event.shiftKey && (event.key === "Backspace" || event.key === "Delete")) {
          if (editorRef.current?.isActive("table")) {
            event.preventDefault();
            editorRef.current.chain().focus().deleteTable().run();
            return true;
          }
        }
        // Plain Backspace/Delete when a table (or all of its cells) is selected removes it.
        if (event.key === "Backspace" || event.key === "Delete") {
          const { state } = view;
          const sel = state.selection as unknown as {
            from: number; to: number; empty: boolean;
            node?: { type: { name: string } };
            $anchorCell?: unknown;
          };
          // Whole-table node selection
          if (sel.node?.type?.name === "table") {
            event.preventDefault();
            editorRef.current?.chain().focus().deleteTable().run();
            return true;
          }
          // Cell selection covering every cell in the table
          if (sel.$anchorCell !== undefined) {
            let tablePos: number | null = null;
            let tableNode: { nodeSize: number } | null = null;
            state.doc.nodesBetween(sel.from, sel.to, (node, pos) => {
              if (node.type.name === "table" && tablePos === null) {
                tablePos = pos;
                tableNode = node as unknown as { nodeSize: number };
              }
              return true;
            });
            if (tablePos === null) {
              // walk up from the selection to find the enclosing table
              const $from = state.doc.resolve(sel.from);
              for (let d = $from.depth; d > 0; d--) {
                if ($from.node(d).type.name === "table") {
                  tablePos = $from.before(d);
                  tableNode = $from.node(d) as unknown as { nodeSize: number };
                  break;
                }
              }
            }
            if (tablePos !== null && tableNode) {
              const start = tablePos as number;
              const end = start + (tableNode as { nodeSize: number }).nodeSize;
              // selection touches first and last cell => treat as "all selected"
              if (sel.from <= start + 3 && sel.to >= end - 3) {
                event.preventDefault();
                editorRef.current?.chain().focus().deleteTable().run();
                return true;
              }
            }
          }
        }
        return false;
      },

      handlePaste(view, event) {
        const text = event.clipboardData?.getData("text/plain")?.trim();

        if (text && URL_RE.test(text)) {
          event.preventDefault();
          insertLinkCard(view, text);
          return true;
        }
        const items = Array.from(event.clipboardData?.items ?? []);
        // Two or more images at once become one gallery; a single image stays a plain image.
        const pasted = items.filter((it) => it.kind === "file" && it.type.startsWith("image/")).map((it) => it.getAsFile()).filter((f): f is File => !!f);
        if (pasted.length >= 2 && editorRef.current) {
          event.preventDefault();
          void insertGallery(editorRef.current, pasted);
          return true;
        }
        for (const item of items) {
          if (item.type.startsWith("image/")) {
            const file = item.getAsFile();
            if (file) {
              event.preventDefault();
              void uploadAndInsertImage(() => editorRef.current?.view ?? view, file);
              return true;
            }
          }
        }
        return false;
      },
      handleDrop(view, event) {
        const files = Array.from(event.dataTransfer?.files ?? []);
        const dropped = files.filter(isImageFile);
        if (dropped.length >= 2 && editorRef.current) {
          event.preventDefault();
          void insertGallery(editorRef.current, dropped);
          return true;
        }
        const image = files.find(isImageFile);
        if (image) {
          event.preventDefault();
          void uploadAndInsertImage(() => editorRef.current?.view ?? view, image);
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor }) => {
      onChangeRef.current(editor.getJSON(), editor.getText(), editor.getHTML());
    },
    onBlur: ({ editor }) => {
      // iOS home-screen Safari can commit the final autocorrect/composition
      // transaction at blur time. Capture the editor one last time, then ask
      // the parent to flush immediately instead of waiting on a debounce timer.
      onChangeRef.current(editor.getJSON(), editor.getText(), editor.getHTML());
      onBlurRef.current?.();
    },
  });

  useEffect(() => {
    if (!editor) return;
    if (ignoreExternalUpdates) return;
    if (editor.isFocused) return;
    if (!initialJSON || !Object.keys(initialJSON).length) return;
    const current = editor.getJSON();
    if (JSON.stringify(current) !== JSON.stringify(initialJSON)) {
      editor.commands.setContent(initialJSON, { emitUpdate: false });
    }
  }, [editor, initialJSON, ignoreExternalUpdates]);

  useEffect(() => {
    if (!editor) return;
    if (editor.isEditable !== editable) editor.setEditable(editable);
  }, [editor, editable]);

  // The formatting bar only belongs on screen while the caret is in the text.
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (!editor) return;
    const onFocus = () => setFocused(true);
    const onBlur = () => setFocused(false);
    editor.on("focus", onFocus);
    editor.on("blur", onBlur);
    setFocused(editor.isFocused);
    return () => {
      editor.off("focus", onFocus);
      editor.off("blur", onBlur);
    };
  }, [editor]);

  // Phones get one compact bar pinned above the keyboard, only while typing.
  // The short delay keeps it up through a tap on one of its own buttons.
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 899px)");
    const f = () => setPhone(mq.matches); f();
    mq.addEventListener("change", f);
    return () => mq.removeEventListener("change", f);
  }, []);
  const [barOn, setBarOn] = useState(false);
  useEffect(() => {
    if (focused) { setBarOn(true); return; }
    const t = setTimeout(() => setBarOn(false), 160);
    return () => clearTimeout(t);
  }, [focused]);

  const onEditorReadyRef = useRef(onEditorReady);
  onEditorReadyRef.current = onEditorReady;
  useEffect(() => {
    if (editor) onEditorReadyRef.current?.(editor);
  }, [editor]);

  editorRef.current = editor;
  const annoCreateRef = useRef<((k: AnnoKind) => void) | null>(null);
  const annotate = Boolean(annotationItemId && userId && editable);
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(hover: none), (max-width: 768px)");
    const f = () => setNarrow(mq.matches); f();
    mq.addEventListener("change", f);
    return () => mq.removeEventListener("change", f);
  }, []);

  // Portalled menus must also follow scrolls in focus views and nested panels.
  useEffect(() => {
    if (!editor || !editable) return;
    let frame = 0;
    const reposition = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!editor.isDestroyed && !editor.state.selection.empty) {
          editor.commands.setMeta("workspaceSelectionMenu", "updatePosition");
        }
      });
    };
    document.addEventListener("scroll", reposition, true);
    window.visualViewport?.addEventListener("resize", reposition);
    window.visualViewport?.addEventListener("scroll", reposition);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("scroll", reposition, true);
      window.visualViewport?.removeEventListener("resize", reposition);
      window.visualViewport?.removeEventListener("scroll", reposition);
    };
  }, [editor, editable]);

  if (!editor) return null;
  const content = <EditorContent editor={editor} />;


  return (
    <div className={`ws-editor${annotate ? " has-anno" : ""}`}>
      {editable && (dailyCard ? <Toolbar editor={editor} userId={userId} dailyCard onAnnotate={annotate ? (k) => annoCreateRef.current?.(k) : undefined} /> : phone
        ? <Toolbar editor={editor} userId={userId} compact visible={barOn} onControlFocus={setFocused} onAnnotate={annotate ? (k) => annoCreateRef.current?.(k) : undefined} />
        : (!hideToolbarUntilFocused || focused) && <Toolbar editor={editor} userId={userId} />)}
      {editable && (
        <BubbleMenu
          editor={editor}
          pluginKey="workspaceSelectionMenu"
          className={`ws-selection-menu${phone && barOn ? " phone-bar-active" : ""}`}
          appendTo={() => document.body}
          options={{
            strategy: "fixed",
            placement: narrow ? "bottom" : "top",
            offset: 8,
            flip: { padding: 12 },
            shift: { padding: 12 },
          }}
          shouldShow={({ editor, from, to }) => !editor.isActive("image") && !editor.isActive("photoGallery") && showSelectionFormatting(phone, barOn, from !== to)}
        >
          <MobileBubble editor={editor} onAnnotate={annotate ? (k) => annoCreateRef.current?.(k) : undefined} />
        </BubbleMenu>
      )}
      {annotate ? (
        <AnnotationLayer dailyCard={dailyCard} editor={editor} itemId={annotationItemId!} userId={userId} otherPageIds={otherPageAnnotationIds} createRef={annoCreateRef}>
          {content}
        </AnnotationLayer>
      ) : content}
      {editable && <TableDeleteButton editor={editor} />}
    </div>
  );
}

/** Floating "delete table" affordance shown whenever the caret sits in a table. */
function TableDeleteButton({ editor }: { editor: Editor }) {
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  useEffect(() => {
    const update = () => {
      if (!editor.isActive("table")) { setPos(null); return; }
      const wrap = editor.view.dom.closest(".ws-editor") as HTMLElement | null;
      const node = editor.view.domAtPos(editor.state.selection.from).node as Node;
      const el = (node.nodeType === 1 ? (node as HTMLElement) : node.parentElement) as HTMLElement | null;
      const table = el?.closest("table") as HTMLElement | null;
      if (!wrap || !table) { setPos(null); return; }
      const w = wrap.getBoundingClientRect();
      const t = table.getBoundingClientRect();
      setPos({ top: t.top - w.top - 12, left: t.right - w.left - 22 });
    };
    update();
    editor.on("selectionUpdate", update);
    editor.on("transaction", update);
    return () => {
      editor.off("selectionUpdate", update);
      editor.off("transaction", update);
    };
  }, [editor]);

  if (!pos) return null;
  return (
    <button
      type="button"
      title="Delete table"
      aria-label="Delete table"
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => editor.chain().focus().deleteTable().run()}
      style={{
        position: "absolute",
        top: pos.top,
        left: pos.left,
        width: 22,
        height: 22,
        borderRadius: 999,
        border: "1px solid var(--border)",
        background: "var(--card)",
        color: "var(--foreground)",
        fontSize: 13,
        lineHeight: "20px",
        cursor: "pointer",
        boxShadow: "0 1px 4px rgba(24,26,77,0.18)",
        zIndex: 5,
      }}
    >
      ×
    </button>
  );
}


function MobileBubble({ editor, onAnnotate }: { editor: Editor; onAnnotate?: (k: AnnoKind) => void }) {
  // preventDefault on pointerdown (covers mouse + touch + pen) is required
  // to stop iOS Safari from collapsing the selection before onClick fires.
  const hold = (e: React.SyntheticEvent) => e.preventDefault();
  const b = (cls: string, on: boolean, run: () => void, label: React.ReactNode, title?: string) => (
    <button type="button" className={`ws-bb-btn ${cls} ${on ? "on" : ""}`} onPointerDown={hold} onMouseDown={hold} onClick={run} title={title}>{label}</button>
  );
  const dot = (c: string) => <span className="ws-bb-dot" style={{ background: c }} />;
  return (
    <div className="ws-bubble">
      {b("", editor.isActive("bold"), () => editor.chain().focus().toggleBold().run(), "B", "Bold")}
      {b("", editor.isActive("italic"), () => editor.chain().focus().toggleItalic().run(), <i>I</i>, "Italic")}
      {b("", editor.isActive("underline"), () => editor.chain().focus().toggleUnderline().run(), <u>U</u>, "Underline")}
      {b("", editor.isActive("highlight"), () => editor.chain().focus().toggleHighlight({ color: "#FDE68A" }).run(), "🖍", "Highlight")}
      {onAnnotate && (
        <>
          <span className="ws-bb-sep" />
          {b("ws-bb-anno", false, () => onAnnotate("note"), <>{dot("#C9D18A")}Note</>, "Add a margin note")}
          {b("ws-bb-anno", false, () => onAnnotate("question"), <>{dot("#F4C2CD")}<span className="lg">Question</span><span className="sm">Ask</span></>, "Ask a question")}
          {b("ws-bb-anno", false, () => onAnnotate("word"), <>{dot("#FFD27A")}<span className="lg">Study this word</span><span className="sm">Word</span></>, "Study this word")}
        </>
      )}
    </div>
  );
}

/* ── Toolbar icons ─────────────────────────────────────────────────── */
const I = {
  bold: <svg viewBox="0 0 24 24"><path d="M7 5h6.5a4 4 0 0 1 0 8H7z" /><path d="M7 13h7a4 4 0 0 1 0 8H7z" /></svg>,
  italic: <svg viewBox="0 0 24 24"><line x1="14" y1="4" x2="9" y2="20" /><line x1="6" y1="20" x2="10" y2="20" /><line x1="13" y1="4" x2="17" y2="4" /></svg>,
  underline: <svg viewBox="0 0 24 24"><path d="M6 4v7a6 6 0 0 0 12 0V4" /><line x1="5" y1="20" x2="19" y2="20" /></svg>,
  bullet: <svg viewBox="0 0 24 24"><circle cx="4.5" cy="6" r="1" /><circle cx="4.5" cy="12" r="1" /><circle cx="4.5" cy="18" r="1" /><line x1="9" y1="6" x2="20" y2="6" /><line x1="9" y1="12" x2="20" y2="12" /><line x1="9" y1="18" x2="20" y2="18" /></svg>,
  ordered: <svg viewBox="0 0 24 24"><text x="1.5" y="8" fontSize="7" stroke="none" fill="currentColor">1</text><text x="1.5" y="14" fontSize="7" stroke="none" fill="currentColor">2</text><text x="1.5" y="20" fontSize="7" stroke="none" fill="currentColor">3</text><line x1="9" y1="6" x2="20" y2="6" /><line x1="9" y1="12" x2="20" y2="12" /><line x1="9" y1="18" x2="20" y2="18" /></svg>,
  quote: <svg viewBox="0 0 24 24"><path d="M7 8a3 3 0 0 0-3 3v2a2 2 0 0 0 2 2h2v-4H6a1 1 0 0 1 1-1z" /><path d="M16 8a3 3 0 0 0-3 3v2a2 2 0 0 0 2 2h2v-4h-2a1 1 0 0 1 1-1z" /></svg>,
  quoteLine: <svg viewBox="0 0 24 24"><line x1="5" y1="4" x2="5" y2="20" /><line x1="10" y1="7" x2="20" y2="7" /><line x1="10" y1="12" x2="18" y2="12" /><line x1="10" y1="17" x2="20" y2="17" /></svg>,
  indent: <svg viewBox="0 0 24 24"><line x1="4" y1="6" x2="20" y2="6" /><line x1="10" y1="12" x2="20" y2="12" /><line x1="10" y1="18" x2="20" y2="18" /><polyline points="4 10 8 12 4 14" /></svg>,
  outdent: <svg viewBox="0 0 24 24"><line x1="4" y1="6" x2="20" y2="6" /><line x1="10" y1="12" x2="20" y2="12" /><line x1="10" y1="18" x2="20" y2="18" /><polyline points="8 10 4 12 8 14" /></svg>,
  divider: <svg viewBox="0 0 24 24"><line x1="4" y1="12" x2="20" y2="12" strokeDasharray="3 3" /></svg>,
  highlight: <svg viewBox="0 0 24 24"><path d="M9 11 15 5l4 4-6 6" /><path d="M9 11 5 15v4h4l4-4" /></svg>,
  textColor: <svg viewBox="0 0 24 24"><path d="M5 20 11 4h2l6 16" /><path d="M8 14h8" /></svg>,
  plus: <svg viewBox="0 0 24 24" style={{ width: 15, height: 15 }}><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>,
  chevron: <svg viewBox="0 0 24 24"><polyline points="6 9 12 15 18 9" /></svg>,
  callout: <svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="3" /><line x1="4" y1="10" x2="20" y2="10" /></svg>,
  undo: <svg viewBox="0 0 24 24"><path d="M9 14 4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /></svg>,
  redo: <svg viewBox="0 0 24 24"><path d="m15 14 5-5-5-5" /><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" /></svg>,
  toggle: <svg viewBox="0 0 24 24"><path d="m9 6 6 6-6 6" /><line x1="17" y1="6" x2="21" y2="6" /><line x1="17" y1="12" x2="21" y2="12" /><line x1="17" y1="18" x2="21" y2="18" /></svg>,
  table: <svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2" /><line x1="3" y1="10" x2="21" y2="10" /><line x1="9" y1="10" x2="9" y2="20" /></svg>,
  gallery: <svg viewBox="0 0 24 24"><rect x="7" y="3" width="14" height="13" rx="2" /><path d="M3 8v11a2 2 0 0 0 2 2h12" /><path d="M8 13l3-3 3 3 2-2 5 5" /></svg>,
  image: <svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="1.5" /><path d="M4 17l5-5 4 4 3-3 4 4" /></svg>,
  task: <svg viewBox="0 0 24 24"><rect x="3" y="4" width="6" height="6" rx="1.5" /><path d="m4.5 7 1 1 2-2" /><rect x="3" y="14" width="6" height="6" rx="1.5" /><line x1="12" y1="7" x2="21" y2="7" /><line x1="12" y1="17" x2="21" y2="17" /></svg>,
  link: <svg viewBox="0 0 24 24"><path d="M10 13a5 5 0 0 0 7 0l2-2a5 5 0 0 0-7-7l-1 1" /><path d="M14 11a5 5 0 0 0-7 0l-2 2a5 5 0 0 0 7 7l1-1" /></svg>,
};

function Toolbar({ editor, userId, dailyCard = false, compact = false, visible = true, onControlFocus, onAnnotate }: { editor: Editor; userId: string; dailyCard?: boolean; onAnnotate?: (k: AnnoKind) => void; /** Phone layout: one floating row, the rest behind "Aa" and "+". */ compact?: boolean; visible?: boolean; onControlFocus?: (focused: boolean) => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const [menu, setMenu] = useState<null | "heading" | "hl" | "color" | "quote" | "insert" | "table" | "more" | "annotate">(null);
  const [calloutIcon, setCalloutIcon] = useState("");

  // Use the visible viewport, not keyboard-height guesses: Safari can resize
  // and pan the viewport independently, especially outside Focus mode.
  useEffect(() => {
    if (!compact) return;
    if (!visible) { setMenu(null); return; }
    const vv = window.visualViewport;
    const place = () => {
      const el = barRef.current;
      if (!el) return;
      el.classList.toggle("at-edge", !vv || window.innerHeight - vv.height < 60);
      const position = formattingBarPosition(vv ?? { offsetTop: 0, offsetLeft: 0, height: window.innerHeight, width: window.innerWidth }, el.offsetHeight);
      el.style.top = `${position.top}px`;
      el.style.left = `${position.left}px`;
      el.style.width = `${position.width}px`;
    };
    const observer = new ResizeObserver(place);
    if (barRef.current) observer.observe(barRef.current);
    place();
    vv?.addEventListener("resize", place);
    vv?.addEventListener("scroll", place);
    window.addEventListener("resize", place);
    return () => {
      observer.disconnect();
      vv?.removeEventListener("resize", place);
      vv?.removeEventListener("scroll", place);
      window.removeEventListener("resize", place);
    };
  }, [compact, visible, editor]);

  // Toolbar sticks via CSS — no scroll-driven transforms (they caused
  // shimmering as the visual viewport updated).

  useEffect(() => {
    if (!menu) return;
    const onDown = (e: PointerEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) setMenu(null);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [menu]);

  // Keep the open popover inside the viewport. The dropdowns are anchored to
  // their toolbar group with `left:0`; when a group sits near the right edge
  // (Insert/Table on wide toolbars) or wraps to an odd spot on narrow screens,
  // the 220px menu can spill past the screen edge and clip its labels. Shift
  // it horizontally so both edges stay on-screen.
  useEffect(() => {
    if (!menu) return;
    const clamp = () => {
      const el = document.querySelector<HTMLElement>(".ws-popover");
      if (!el) return;
      const r = el.getBoundingClientRect();
      const vw = window.innerWidth;
      let dx = 0;
      if (r.right > vw - 8) dx = vw - 8 - r.right;
      if (r.left + dx < 8) dx = 8 - r.left;
      el.style.transform = dx ? `translateX(${dx}px)` : "";
    };
    // run after the popover paints
    const id = requestAnimationFrame(clamp);
    window.addEventListener("resize", clamp);
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener("resize", clamp);
    };
  }, [menu]);

  const addLinkRef = useRef<() => void>(() => {});
  useEffect(() => {
    const dom = editor.view.dom;
    const on = (e: Event) => {
      const cmd = (e as CustomEvent).detail;
      if (cmd === "insert") setMenu("insert");
      else if (cmd === "image") fileRef.current?.click();
      else if (cmd === "gallery") galleryRef.current?.click();
      else if (cmd === "link") addLinkRef.current();
    };
    dom.addEventListener("cc:editor-cmd", on);
    return () => dom.removeEventListener("cc:editor-cmd", on);
  }, [editor]);

  useEffect(() => {
    if (menu !== "insert") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); setMenu(null); editor.commands.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menu, editor]);

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    const url = await uploadImage(f);
    if (url && !editor.isDestroyed) editor.chain().focus().setImage({ src: url }).run();
  };

  const onGalleryFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length) void insertGallery(editor, files);
  };
  const galleryInput = <input ref={galleryRef} type="file" accept="image/*,.heic,.heif" multiple hidden onChange={onGalleryFiles} />;

  const btn = (label: React.ReactNode, onClick: () => void, active = false, title?: string, extra?: React.ReactNode) => (
    <button
      type="button"
      className={`ws-tb-btn ${active ? "on" : ""}`}
      onPointerDown={(e) => e.preventDefault()}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      title={title}
      aria-label={title}
    >
      {label}
      {extra}
    </button>
  );

  const addLinkCard = async () => {
    const url = window.prompt("Paste a URL to add as a card:");
    if (!url) return;
    if (!URL_RE.test(url.trim())) {
      alert("Please enter a full URL starting with http(s)://");
      return;
    }
    await insertLinkCard(editor.view, url.trim());
  };

  // Cmd/Ctrl+K: link the selected text, or remove an existing link.
  addLinkRef.current = () => {
    if (editor.isActive("link")) { editor.chain().focus().extendMarkRange("link").unsetLink().run(); return; }
    const url = window.prompt("Link to (URL):");
    if (!url) return editor.commands.focus() && undefined;
    const href = /^https?:\/\//i.test(url.trim()) ? url.trim() : `https://${url.trim()}`;
    const { empty } = editor.state.selection;
    if (empty) editor.chain().focus().insertContent({ type: "text", text: url.trim(), marks: [{ type: "link", attrs: { href } }] }).run();
    else editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
  };

  const inTable = editor.isActive("table");
  const inCallout = editor.isActive("callout");
  const calloutStyle = editor.getAttributes("callout").style === "outline" ? "outline" : "filled";
  const setCalloutStyle = (style: "filled" | "outline") => {
    editor.chain().focus().updateAttributes("callout", { style }).run();
    setMenu(null);
  };
  const setCalloutIconValue = (emoji: string) => {
    editor.chain().focus().updateAttributes("callout", { emoji: emoji.trim() }).run();
    setMenu(null);
  };
  const inQuote = editor.isActive("blockquote");
  const headingLevel = ([1, 2, 3] as const).find((l) => editor.isActive("heading", { level: l }));
  const headingLabel = headingLevel ? `Heading ${headingLevel}` : "Paragraph";
  const hlColor = (editor.getAttributes("highlight")?.color as string) || "transparent";
  const txColor = (editor.getAttributes("textStyle")?.color as string) || "#20201C";
  const quoteLineColor = safeQuoteLineColor(editor.getAttributes("blockquote")?.lineColor) ?? DEFAULT_QUOTE_LINE_COLOR;
  const setQuoteLineColor = (color: string | null) => {
    editor.chain().focus().updateAttributes("blockquote", { lineColor: color }).run();
    if (compact) setMenu(null);
  };
  const toggle = (name: typeof menu) => setMenu((m) => (m === name ? null : name));

  const hlSwatches = (
    <>
            {HIGHLIGHT_COLORS.filter(isPickableColor).map((c) => (
              <button
                key={c.name}
                className="ws-swatch"
                title={c.name}
                style={{ background: c.value || "var(--card)", borderColor: c.value ? "transparent" : "rgba(32,32,28,0.35)", borderStyle: c.value ? "solid" : "dashed" }}
                onClick={() => {
                  const { empty, $from } = editor.state.selection;
                  let chain = editor.chain().focus();
                  if (empty) chain = chain.setTextSelection({ from: $from.start(), to: $from.end() });
                  if (!c.value) chain.unsetHighlight().run();
                  else chain.setHighlight({ color: c.value }).run();
                  setMenu(null);
                }}
              >
                {c.value ? "" : "✕"}
              </button>
            ))}
    </>
  );
  const colorSwatches = (
    <>
            {TEXT_COLORS.filter(isPickableColor).map((c) => (
              <button
                key={c.name}
                className="ws-swatch"
                title={c.name}
                style={{ background: c.value || "var(--card)", borderColor: c.value ? "transparent" : "rgba(32,32,28,0.35)", borderStyle: c.value ? "solid" : "dashed", color: "var(--foreground)" }}
                onClick={() => {
                  if (!c.value) editor.chain().focus().unsetColor().run();
                  else editor.chain().focus().setColor(c.value).run();
                  setMenu(null);
                }}
              >
                {c.value ? "" : "✕"}
              </button>
            ))}
    </>
  );
  const quoteLineControls = (
    <>
      {QUOTE_LINE_COLORS.filter(isPickableColor).map((c) => (
        <button
          key={c.name}
          type="button"
          className="ws-swatch"
          title={`Quote line ${c.name}`}
          aria-label={`Quote line ${c.name}`}
          style={{ background: c.value, borderColor: quoteLineColor === c.value ? "var(--foreground)" : "transparent" }}
          onClick={() => setQuoteLineColor(c.value)}
        />
      ))}
      <label className="ws-color-custom" title="Choose any quote line color">
        <input
          type="color"
          aria-label="Custom quote line color"
          value={quoteLineColor}
          onChange={(e) => setQuoteLineColor(e.target.value)}
        />
        <span>Custom</span>
      </label>
    </>
  );
  const insertItems = (
    <>
            {!inCallout && (
              <button className="ws-popbtn" onClick={() => { editor.chain().focus().toggleCallout().run(); setMenu(null); }}>{I.callout}Callout<span className="ws-kbd">{`${mod}+${alt}+C`}</span></button>
            )}
            {inCallout && <>
              <div className="ws-popover-label">Callout style</div>
              <div style={{ display: "flex", gap: 6 }}>
                <button type="button" className="ws-popbtn" aria-pressed={calloutStyle === "filled"} onClick={() => setCalloutStyle("filled")}>Filled</button>
                <button type="button" className="ws-popbtn" aria-pressed={calloutStyle === "outline"} onClick={() => setCalloutStyle("outline")}>Outline</button>
              </div>
              <div className="ws-popover-label">Callout icon</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                {["💡", "📖", "🙏", "✨", "❤️", "📌"].map((emoji) => (
                  <button type="button" key={emoji} className="ws-tb-btn" aria-label={`Callout icon ${emoji}`} onClick={() => setCalloutIconValue(emoji)}>{emoji}</button>
                ))}
              </div>
              <div style={{ display: "flex", gap: 6, alignItems: "center" }} onPointerDown={(e) => e.stopPropagation()} onMouseDown={(e) => e.stopPropagation()}>
                <input aria-label="Custom callout icon" placeholder="Type or paste an emoji" value={calloutIcon} maxLength={32} onFocus={() => onControlFocus?.(true)} onBlur={() => onControlFocus?.(editor.isFocused)} onChange={(e) => setCalloutIcon(e.target.value)} style={{ minWidth: 0, width: 160, flex: 1, padding: "6px 8px", fontSize: compact ? 16 : undefined, border: "1px solid var(--border)", borderRadius: 6, background: "var(--card)", color: "var(--foreground)" }} />
                <button type="button" className="ws-popbtn" disabled={!calloutIcon.trim()} onClick={() => setCalloutIconValue(calloutIcon)}>Apply icon</button>
              </div>
              <button type="button" className="ws-popbtn" onClick={() => setCalloutIconValue("")}>Remove icon</button>
              <button type="button" className="ws-popbtn" onClick={() => { indentSmart(editor); setMenu(null); }}>Indent callout</button>
              <button type="button" className="ws-popbtn" onClick={() => { outdentSmart(editor); setMenu(null); }}>Outdent callout</button>
              {[
                { tone: "amber", label: "Amber callout", swatch: "#FFF4D6" },
                { tone: "teal", label: "Teal callout", swatch: "#E4F1EE" },
                { tone: "blush", label: "Blush callout", swatch: "#FBE3E9" },
                { tone: "lime", label: "Lime callout", swatch: "#F2F4C7" },
                { tone: "neutral", label: "Grey callout", swatch: "#C9C6C0" },
              ].map((t) => (
                <button
                  key={t.tone}
                  className="ws-popbtn"
                  onClick={() => { editor.chain().focus().updateAttributes("callout", { tone: t.tone }).run(); setMenu(null); }}
                >
                  <span style={{ display: "inline-block", width: 14, height: 14, borderRadius: 3, background: t.swatch, border: "1px solid var(--border)" }} />
                  {t.label}
                </button>
              ))}
              <button className="ws-popbtn" onClick={() => { editor.chain().focus().unsetCallout().run(); setMenu(null); }}>Remove callout</button>
            </>}

            <button className="ws-popbtn" onClick={() => { editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(); setMenu(null); }}>{I.table}Table<span className="ws-kbd">{`${mod}+${alt}+B`}</span></button>


            <button className="ws-popbtn" onClick={() => { setMenu(null); fileRef.current?.click(); }}>{I.image}Image<span className="ws-kbd">{`${mod}+${alt}+I`}</span></button>
            <button className="ws-popbtn" onClick={() => { setMenu(null); galleryRef.current?.click(); }}>{I.gallery}Photo gallery</button>
            <button className="ws-popbtn" onClick={() => { setMenu(null); addLinkCard(); }}>{I.link}Link card</button>
            <button className="ws-popbtn" onClick={() => { setMenu(null); addLinkRef.current(); }}>{I.link}Link<span className="ws-kbd">{`${mod}+K`}</span></button>
            <button className="ws-popbtn" onClick={() => { editor.chain().focus().toggleTaskList().run(); setMenu(null); }}>{I.task}Task list<span className="ws-kbd">{`${mod}+${shift}+9`}</span></button>
            <button className="ws-popbtn" onClick={() => { editor.chain().focus().turnIntoToggle().run(); setMenu(null); }}>{I.toggle}Toggle<span className="ws-kbd">{`${mod}+${alt}+T`}</span></button>
    </>
  );
  const tableItems = (
    <>
                <button className="ws-popbtn" onClick={() => editor.chain().focus().addRowAfter().run()}>Row below</button>
                <button className="ws-popbtn" onClick={() => editor.chain().focus().addRowBefore().run()}>Row above</button>
                <button className="ws-popbtn" onClick={() => editor.chain().focus().addColumnAfter().run()}>Column right</button>
                <button className="ws-popbtn" onClick={() => editor.chain().focus().addColumnBefore().run()}>Column left</button>
                <button className="ws-popbtn" onClick={() => editor.chain().focus().toggleHeaderRow().run()}>Toggle header row</button>
                <div className="ws-popdiv" />
                {(["row", "col"] as const).map((w) => (
                  <div key={w}>
                    <p className="ws-popover-label" style={{ margin: "4px 8px 2px" }}>{w === "row" ? "Row color" : "Column color"}</p>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 4, padding: "2px 8px 6px", maxWidth: 200 }}>
                      {CELL_COLORS.filter(isPickableColor).map((c) => (
                        <button
                          key={c.name}
                          type="button"
                          title={c.name}
                          aria-label={`${w === "row" ? "Row" : "Column"} ${c.name}`}
                          onClick={() => colorTableLine(editor, w, c.value)}
                          style={{ width: 22, height: 22, borderRadius: 5, border: "1px solid var(--border)", background: c.value || "linear-gradient(135deg,var(--card) 45%,var(--danger-bg) 47%,var(--danger-bg) 53%,var(--card) 55%)", cursor: "pointer" }}
                        />
                      ))}
                    </div>
                  </div>
                ))}
                <div className="ws-popdiv" />
                <button className="ws-popbtn" onClick={() => editor.chain().focus().deleteRow().run()}>Delete this row</button>
                <button className="ws-popbtn" onClick={() => editor.chain().focus().deleteColumn().run()}>Delete this column</button>
                <button className="ws-popbtn" onClick={() => { editor.chain().focus().deleteTable().run(); setMenu(null); }}>Delete entire table</button>
    </>
  );

  if (dailyCard) {
    const dailyPopup = (label: string, trigger: React.ReactNode, content: React.ReactNode, className = "") => {
      const key = label === "Paragraph style" ? "heading" : label === "Highlight" ? "hl" : label === "Insert" ? "insert" : "more";
      return <Popover open={menu === key} onOpenChange={open => setMenu(open ? key : null)}>
      <PopoverTrigger asChild><button type="button" aria-label={label} className={`ws-tb-dd ${className}`} onMouseDown={e => e.preventDefault()}>{trigger}</button></PopoverTrigger>
      <PopoverContent className="dw-more-menu" style={{zIndex:2500}} align="start" onCloseAutoFocus={e => e.preventDefault()} onClick={e => {if((e.target as Element).closest("button")) setMenu(null);}}>{content}</PopoverContent>
    </Popover>;
    };
    const styles = <>{([1,2,3] as const).map(level => <button type="button" key={level} className="ws-popbtn" onClick={() => editor.chain().focus().setHeading({level}).run()}>Heading {level}</button>)}<button type="button" className="ws-popbtn" onClick={() => editor.chain().focus().setParagraph().run()}>Paragraph</button></>;
    return <div className="ws-toolbar dw-tools" ref={barRef} role="toolbar" aria-label="Note formatting">
      <span className="dw-desktop-tool">{dailyPopup("Paragraph style", <>{headingLabel} {I.chevron}</>,styles)}</span>
      {btn(I.bold, () => editor.chain().focus().toggleBold().run(),editor.isActive("bold"),"Bold")}
      <span className="dw-desktop-tool">{btn(I.italic, () => editor.chain().focus().toggleItalic().run(),editor.isActive("italic"),"Italic")}</span>
      {dailyPopup("Highlight",I.highlight,<div className="dw-more-colors">{hlSwatches}</div>)}
      {btn(I.bullet, () => toggleListPreservingIndent(editor,"bulletList"),editor.isActive("bulletList"),"Bulleted list")}
      {dailyPopup("Insert",<>{I.plus}<span className="dw-insert-label">Insert</span></>,<div>{insertItems}</div>)}
      {dailyPopup("More formatting", "⋯", <>
        <div className="dw-more-colors">{styles}</div>
        {btn(I.italic,() => editor.chain().focus().toggleItalic().run(),editor.isActive("italic"),"Italic")}
        {btn(I.undo,() => editor.chain().focus().undo().run(),false,"Undo")}
        {btn(I.redo,() => editor.chain().focus().redo().run(),false,"Redo")}
        {btn(I.underline,() => editor.chain().focus().toggleUnderline().run(),editor.isActive("underline"),"Underline")}
        {btn(I.ordered,() => toggleListPreservingIndent(editor,"orderedList"),editor.isActive("orderedList"),"Numbered list")}
        {btn(I.task,() => editor.chain().focus().toggleTaskList().run(),editor.isActive("taskList"),"Checklist")}
        {btn(I.quote,() => editor.chain().focus().toggleBlockquote().run(),editor.isActive("blockquote"),"Quote")}
        {btn(I.toggle,() => editor.chain().focus().turnIntoToggle().run(),editor.isActive("toggleBlock"),"Toggle")}
        {btn(I.indent,() => {indentSmart(editor);},false,"Indent")}
        {btn(I.outdent,() => {outdentSmart(editor);},false,"Outdent")}
        {btn(I.divider,() => editor.chain().focus().setHorizontalRule().run(),false,"Divider")}
        <div className="dw-more-colors"><span>Text color</span>{colorSwatches}</div>
        {inQuote && <div className="dw-more-colors"><span>Quote line color</span>{quoteLineControls}</div>}
        {onAnnotate && <div className="dw-more-colors">{([ ["note","Add a margin note"],["question","Ask a question"],["word","Study this word"] ] as const).map(([kind,label]) => <button key={kind} type="button" className="ws-popbtn" disabled={editor.state.selection.empty} onClick={() => onAnnotate(kind)}>{label}</button>)}</div>}
        {inTable && <div>{tableItems}</div>}
      </>)}
      <span className="dw-margin-slot" />
      <input ref={fileRef} type="file" accept="image/*,.heic,.heif" hidden onChange={onFile} />{galleryInput}
    </div>;
  }

  if (compact) {
    if (typeof document === "undefined") return null;
    const chip = (label: string, on: boolean, run: () => void) => (
      <button type="button" className={`ws-mtb-chip${on ? " on" : ""}`} onClick={() => { run(); setMenu(null); }}>{label}</button>
    );
    return createPortal(
      <div className="ws-mtb" data-active={visible ? "true" : "false"} ref={barRef} style={visible ? undefined : { display: "none" }} role="toolbar" aria-label="Formatting" onPointerDown={(e) => { if ((e.target as HTMLElement).tagName !== "INPUT") e.preventDefault(); }} onMouseDown={(e) => { if ((e.target as HTMLElement).tagName !== "INPUT") e.preventDefault(); }}>
        {menu === "more" && (
          <div className="ws-mtb-panel" role="group" aria-label="More formatting">
            <p className="ws-mtb-sec">Text style</p>
            <div className="ws-mtb-row">
              {chip("Paragraph", !headingLevel, () => editor.chain().focus().setParagraph().run())}
              {([1, 2, 3] as const).map((lvl) => <span key={lvl}>{chip(`Heading ${lvl}`, headingLevel === lvl, () => editor.chain().focus().setHeading({ level: lvl }).run())}</span>)}
            </div>
            <p className="ws-mtb-sec">Lists and layout</p>
            <div className="ws-mtb-row">
              {btn(I.quote, () => { editor.chain().focus().toggleBlockquote().run(); setMenu(null); }, editor.isActive("blockquote"), "Quote")}
              {btn(I.ordered, () => { toggleListPreservingIndent(editor, "orderedList"); setMenu(null); }, editor.isActive("orderedList"), "Numbered list")}
              {btn(I.toggle, () => { editor.chain().focus().turnIntoToggle().run(); setMenu(null); }, editor.isActive("toggleBlock"), "Turn into toggle")}
              {btn(I.indent, () => { indentSmart(editor); }, false, "Indent")}
              {btn(I.outdent, () => { outdentSmart(editor); }, false, "Outdent")}
              {btn(I.divider, () => { editor.chain().focus().setHorizontalRule().run(); setMenu(null); }, false, "Divider")}
              <span className="ws-mtb-gap" />
              {btn(I.undo, () => editor.chain().focus().undo().run(), false, "Undo")}
              {btn(I.redo, () => editor.chain().focus().redo().run(), false, "Redo")}
            </div>
            <p className="ws-mtb-sec">Highlight</p>
            <div className="ws-mtb-row sw">{hlSwatches}</div>
            <p className="ws-mtb-sec">Text color</p>
            <div className="ws-mtb-row sw">{colorSwatches}</div>
            {inQuote && (
              <>
                <p className="ws-mtb-sec">Quote line color</p>
                <div className="ws-mtb-row sw">{quoteLineControls}</div>
                <div className="ws-mtb-row">{chip("Default quote line", false, () => setQuoteLineColor(null))}</div>
              </>
            )}
            {inTable && (
              <>
                <p className="ws-mtb-sec">Table</p>
                <div className="ws-mtb-col">{tableItems}</div>
              </>
            )}
          </div>
        )}
        {menu === "annotate" && onAnnotate && (
          <div className="ws-mtb-panel" role="group" aria-label="Annotate selection">
            <p className="ws-mtb-sec">Annotate</p>
            {editor.state.selection.empty && <p className="ws-mtb-hint">Select a word or passage first.</p>}
            {([
              ["note", "Add a margin note"],
              ["question", "Ask a question"],
              ["word", "Study this word"],
            ] as const).map(([kind, label]) => <button type="button" className="ws-popbtn" key={kind} disabled={editor.state.selection.empty} onClick={() => { setMenu(null); onAnnotate(kind); }}>{label}</button>)}
          </div>
        )}
        {menu === "insert" && (
          <div className="ws-mtb-panel" role="group" aria-label="Insert">
            <div className="ws-mtb-col">{insertItems}</div>
          </div>
        )}
        {btn(I.bold, () => editor.chain().focus().toggleBold().run(), editor.isActive("bold"), "Bold")}
        {btn(I.italic, () => editor.chain().focus().toggleItalic().run(), editor.isActive("italic"), "Italic")}
        {btn(I.underline, () => editor.chain().focus().toggleUnderline().run(), editor.isActive("underline"), "Underline")}
        {btn(I.bullet, () => toggleListPreservingIndent(editor, "bulletList"), editor.isActive("bulletList"), "Bullet list")}
        {btn(I.task, () => editor.chain().focus().toggleTaskList().run(), editor.isActive("taskList"), "Checklist")}
        <span className="ws-mtb-gap" />
        {onAnnotate && <button type="button" className={`ws-tb-btn${menu === "annotate" ? " on" : ""}`} aria-label="Annotate" aria-expanded={menu === "annotate"} onClick={() => toggle("annotate")}><svg viewBox="0 0 24 24"><path d="M21 11a8 8 0 0 1-8 8H7l-4 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4Z" /><path d="M7 8h10M7 12h6" /></svg></button>}
        <button type="button" className={`ws-mtb-dd${menu === "more" ? " on" : ""}`} aria-label="More formatting" aria-expanded={menu === "more"} onClick={() => toggle("more")}>Aa {I.chevron}</button>
        <button type="button" className={`ws-tb-btn${menu === "insert" ? " on" : ""}`} aria-label="Insert" aria-expanded={menu === "insert"} onClick={() => toggle("insert")}>{I.plus}</button>
        <input ref={fileRef} type="file" accept="image/*,.heic,.heif" hidden onChange={onFile} />
        {galleryInput}
      </div>,
      document.body,
    );
  }

  return (
    <div className="ws-toolbar" ref={barRef}>
      <div className="ws-tbgroup">
        {btn(I.undo, () => editor.chain().focus().undo().run(), false, `Undo (${mod}+Z)`)}
        {btn(I.redo, () => editor.chain().focus().redo().run(), false, `Redo (${mod}+${shift}+Z)`)}
      </div>

      <div className="ws-tbdiv" />

      <div className="ws-tbgroup">
        {btn(I.bold, () => editor.chain().focus().toggleBold().run(), editor.isActive("bold"), `Bold (${mod}+B)`)}
        {btn(I.italic, () => editor.chain().focus().toggleItalic().run(), editor.isActive("italic"), `Italic (${mod}+I)`)}
        {btn(I.underline, () => editor.chain().focus().toggleUnderline().run(), editor.isActive("underline"), `Underline (${mod}+U)`)}
      </div>

      <div className="ws-tbdiv" />

      <div className="ws-tbgroup">
        <button
          type="button"
          className={`ws-tb-dd ${menu === "heading" ? "on" : ""}`}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => toggle("heading")}
          title="Text style"
        >
          <span>{headingLabel}</span>
          {I.chevron}
        </button>
        {menu === "heading" && (
          <div className="ws-popover ws-popover-col" onMouseDown={(e) => e.preventDefault()}>
            {([1, 2, 3] as const).map((lvl) => (
              <button
                key={lvl}
                className="ws-popbtn"
                onClick={() => { editor.chain().focus().setHeading({ level: lvl }).run(); setMenu(null); }}
              >
                <span style={{ fontFamily: "var(--font-body)", fontWeight: 900, fontSize: lvl === 1 ? 16 : lvl === 2 ? 14 : 12 }}>Heading {lvl}</span>
                <span className="ws-poptag">H{lvl}</span>
              </button>
            ))}
            <button className="ws-popbtn" onClick={() => { editor.chain().focus().setParagraph().run(); setMenu(null); }}>
              Paragraph<span className="ws-poptag">TXT</span>
            </button>
          </div>
        )}
      </div>

      <div className="ws-tbdiv" />

      <div className="ws-tbgroup">
        {btn(I.bullet, () => toggleListPreservingIndent(editor, "bulletList"), editor.isActive("bulletList"), `Bullet list (${mod}+${shift}+8)`)}
        {btn(I.ordered, () => toggleListPreservingIndent(editor, "orderedList"), editor.isActive("orderedList"), `Numbered list (${mod}+${shift}+7)`)}
        {btn(I.quote, () => editor.chain().focus().toggleBlockquote().run(), editor.isActive("blockquote"), `Quote (${mod}+${shift}+B)`)}
        {inQuote && btn(
          I.quoteLine,
          () => toggle("quote"),
          menu === "quote",
          "Quote line color",
          <span className="ws-tb-swatchbar" style={{ background: quoteLineColor }} />,
        )}
        {inQuote && menu === "quote" && (
          <div className="ws-popover ws-popover-col" aria-label="Quote line colors" onMouseDown={(e) => e.preventDefault()}>
            <p className="ws-popover-label">Quote line color</p>
            <div className="ws-quote-colors">{quoteLineControls}</div>
            <button type="button" className="ws-popbtn" onClick={() => { setQuoteLineColor(null); setMenu(null); }}>Use default color</button>
          </div>
        )}
        {btn(I.task, () => editor.chain().focus().toggleTaskList().run(), editor.isActive("taskList"), `Task list (${mod}+${shift}+9)`)}
        {btn(I.toggle, () => editor.chain().focus().turnIntoToggle().run(), editor.isActive("toggleBlock"), `Turn into toggle (${mod}+${alt}+T)`)}
      </div>

      <div className="ws-tbdiv" />

      <div className="ws-tbgroup">
        {btn(I.indent, () => { indentSmart(editor); }, false, "Indent (Tab)")}
        {btn(I.outdent, () => {
          outdentSmart(editor);
        }, false, "Outdent (Shift+Tab)")}
        {btn(I.divider, () => editor.chain().focus().setHorizontalRule().run(), false, "Divider")}
      </div>

      <div className="ws-tbdiv" />

      {/* Highlight */}
      <div className="ws-tbgroup">
        {btn(
          I.highlight,
          () => toggle("hl"),
          editor.isActive("highlight"),
          `Highlight (${mod}+${shift}+H)`,
          <span className="ws-tb-swatchbar" style={{ background: hlColor }} />
        )}
        {menu === "hl" && (
          <div className="ws-popover" onMouseDown={(e) => e.preventDefault()}>
            <p className="ws-popover-label">Highlight</p>
                        {hlSwatches}
          </div>
        )}
      </div>

      {/* Text color */}
      <div className="ws-tbgroup">
        {btn(
          I.textColor,
          () => toggle("color"),
          false,
          "Text color",
          <span className="ws-tb-swatchbar" style={{ background: txColor }} />
        )}
        {menu === "color" && (
          <div className="ws-popover" onMouseDown={(e) => e.preventDefault()}>
            <p className="ws-popover-label">Text color</p>
                        {colorSwatches}
          </div>
        )}
      </div>

      <div className="ws-tbdiv" />

      {/* Insert */}
      <div className="ws-tbgroup">
        <button
          type="button"
          className={`ws-tb-dd ${menu === "insert" ? "on" : ""}`}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => toggle("insert")}
          title="Insert"
        >
          {I.plus}
          <span>Insert</span>
          {I.chevron}
        </button>
        {menu === "insert" && (
          <div className="ws-popover ws-popover-col" onMouseDown={(e) => e.preventDefault()}>
            {insertItems}
            <p className="ws-popover-label" style={{ margin: "6px 8px 2px" }}>Tip: press {"\\"} to open this menu</p>
          </div>
        )}
      </div>

      {inTable && (
        <>
          <div className="ws-tbdiv" />
          <div className="ws-tbgroup">
            <button
              type="button"
              className={`ws-tb-dd ${menu === "table" ? "on" : ""}`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => toggle("table")}
              title="Table"
            >
              {I.table}
              <span>Table</span>
              {I.chevron}
            </button>
            {menu === "table" && (
              <div className="ws-popover ws-popover-col" onMouseDown={(e) => e.preventDefault()}>
                {tableItems}
              </div>
            )}
          </div>
        </>
      )}

      <input ref={fileRef} type="file" accept="image/*,.heic,.heif" hidden onChange={onFile} />
      {galleryInput}
    </div>
  );
}


async function uploadImage(file: File): Promise<string | null> {
  try {
    // Ask the session who is signed in: the id handed down by the page can still be empty right after it opens.
    const { data: auth } = await supabase.auth.getSession();
    const uid = auth.session?.user.id;
    if (!uid) { alert("Please sign in to add pictures."); return null; }
    // iPhone (HEIC) and large photos are converted and shrunk like gallery photos.
    const { prepareSingleImage } = await import("@/lib/gallery-storage");
    const { body, type, ext } = await prepareSingleImage(file);
    const path = `${uid}/${crypto.randomUUID()}.${ext}`;
    const { error: upErr } = await supabase.storage
      .from("workspace-media")
      .upload(path, body, { upsert: false, contentType: type });
    if (upErr) throw upErr;
    const { data, error } = await supabase.storage
      .from("workspace-media")
      .createSignedUrl(path, 60 * 60 * 24 * 365);
    if (error || !data) throw error ?? new Error("Failed to sign URL");
    return data.signedUrl;
  } catch (e) {
    console.error("workspace image upload failed", e);
    alert("That picture couldn't be added. Please try again, or try a different file.");
    return null;
  }
}

async function uploadAndInsertImage(currentView: () => any, file: File) {
  const url = await uploadImage(file);
  if (!url) return;
  // The upload can take a few seconds: insert into the editor as it is now, not as it was when the picture was dropped.
  const view = currentView();
  if (!view || view.isDestroyed) return;
  const { state, dispatch } = view;
  const node = state.schema.nodes.image.create({ src: url });
  dispatch(state.tr.replaceSelectionWith(node));
}

async function insertLinkCard(view: any, url: string) {
  const domain = safeDomain(url);
  const { state } = view;
  const schema = state.schema;
  const node = schema.nodes.linkCard.create({
    href: url, title: url, description: "", image: "", siteName: "", domain,
  });
  view.dispatch(state.tr.replaceSelectionWith(node));

  try {
    const preview = await fetchOgPreview({ data: { url } });
    const { state: s2 } = view;
    let pos: number | null = null;
    s2.doc.descendants((n: any, p: number) => {
      if (pos !== null) return false;
      if (n.type.name === "linkCard" && n.attrs.href === url && !n.attrs.title) { pos = p; return false; }
      if (n.type.name === "linkCard" && n.attrs.href === url && pos === null) { pos = p; }
      return true;
    });
    if (pos !== null) {
      const attrs = {
        href: preview.url,
        title: preview.title ?? url,
        description: preview.description ?? "",
        image: preview.image ?? "",
        siteName: preview.siteName ?? "",
        domain: preview.domain,
      };
      view.dispatch(s2.tr.setNodeMarkup(pos, undefined, attrs));
    }
  } catch (e) {
    console.warn("OG preview fetch failed", e);
  }
}

function safeDomain(url: string): string {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; }
}

/**
 * Toggle bullet/ordered list while preserving the indent level of the
 * paragraph the cursor is currently in. When wrapping, transfer the
 * paragraph's `indent` onto the new list wrapper and reset it on the
 * paragraph so the bullet sits at the same indent the user was typing at.
 */
function toggleListPreservingIndent(editor: Editor, listType: "bulletList" | "orderedList") {
  const wasActive = editor.isActive(listType);
  // Grab current block indent before toggling.
  const $from = editor.state.selection.$from;
  let blockIndent = 0;
  for (let d = $from.depth; d > 0; d--) {
    const node = $from.node(d);
    if (["paragraph", "heading"].includes(node.type.name)) {
      blockIndent = Number(node.attrs.indent) || 0;
      break;
    }
  }

  const command = listType === "bulletList"
    ? editor.chain().focus().toggleBulletList()
    : editor.chain().focus().toggleOrderedList();
  command.run();

  if (wasActive || blockIndent <= 0) return;

  // After toggling into a list, find the newly-wrapped list ancestor and
  // move the indent from the inner paragraph onto the list wrapper.
  const { state, view } = editor;
  const $pos = state.selection.$from;
  let listPos: number | null = null;
  let listNode: any = null;
  for (let d = $pos.depth; d > 0; d--) {
    const node = $pos.node(d);
    if (node.type.name === listType) {
      listPos = $pos.before(d);
      listNode = node;
      break;
    }
  }
  if (listPos === null || !listNode) return;
  const tr = state.tr.setNodeMarkup(listPos, undefined, { ...listNode.attrs, indent: blockIndent });
  // Reset indent on the paragraph inside the current list item.
  for (let d = $pos.depth; d > 0; d--) {
    const node = $pos.node(d);
    if (node.type.name === "paragraph") {
      const pPos = $pos.before(d);
      tr.setNodeMarkup(pPos, undefined, { ...node.attrs, indent: 0 });
      break;
    }
  }
  view.dispatch(tr);
}

