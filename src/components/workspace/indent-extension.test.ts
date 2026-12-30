import { getSchema } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { TaskList, TaskItem } from "@tiptap/extension-list";
import { EditorState, TextSelection, type Transaction } from "@tiptap/pm/state";
import { sinkListItem, liftListItem } from "@tiptap/pm/schema-list";
import { describe, expect, it } from "vitest";
import { Indent, indentHTMLAttributes, indentSmart, outdentSmart } from "./indent-extension";
import { Callout } from "./callout-node";

const schema = getSchema([StarterKit, TaskList, TaskItem.configure({ nested: true }), Callout, Indent]);

function checklist(texts = ["First"], index = 0) {
  const doc = schema.nodeFromJSON({ type: "doc", content: [{ type: "taskList", content: texts.map((text) => ({
    type: "taskItem", attrs: { checked: false }, content: [{ type: "paragraph", content: [{ type: "text", text }] }],
  })) }] });
  let position = 3;
  if (index > 0) position += doc.child(0).child(0).nodeSize;
  let state = EditorState.create({ schema, doc, selection: TextSelection.create(doc, position) });
  const dispatch = (tr: Transaction) => { state = state.apply(tr); };
  const editor = {
    get state() { return state; },
    view: { dispatch },
    isActive: (type: string) => type === "taskItem",
    chain: () => {
      let command = () => false;
      const chain = {
        focus: () => chain,
        sinkListItem: (type: string) => { command = () => sinkListItem(schema.nodes[type]!)(state, dispatch); return chain; },
        liftListItem: (type: string) => { command = () => liftListItem(schema.nodes[type]!)(state, dispatch); return chain; },
        run: () => command(),
      };
      return chain;
    },
  };
  return editor;
}

describe("checkbox indentation", () => {
  it("shifts the first or only checkbox and its text together by 24px", () => {
    for (const texts of [["First"], ["First", "Second"]]) {
      const editor = checklist(texts);
      expect(indentSmart(editor)).toBe(true);
      expect(editor.state.doc.child(0).attrs.indent).toBe(1);
      expect(indentHTMLAttributes("taskList", 1).style).toBe("margin-left:24px;");
      expect(editor.state.doc.child(0).child(0).child(0).attrs.indent).toBe(0);
    }
  });

  it("limits standalone checklist indentation to six levels", () => {
    const editor = checklist();
    for (let i = 0; i < 6; i++) expect(indentSmart(editor)).toBe(true);
    expect(indentSmart(editor)).toBe(false);
    expect(editor.state.doc.child(0).attrs.indent).toBe(6);
  });

  it("outdents without removing the checkbox or its text", () => {
    const editor = checklist();
    indentSmart(editor);
    expect(outdentSmart(editor)).toBe(true);
    expect(editor.state.doc.child(0).attrs.indent).toBe(0);
    expect(editor.state.doc.child(0).child(0).type.name).toBe("taskItem");
    expect(editor.state.doc.textContent).toBe("First");
    expect(outdentSmart(editor)).toBe(false);
  });

  it("still nests subsequent checkboxes and lifts them back out", () => {
    const editor = checklist(["First", "Second"], 1);
    expect(indentSmart(editor)).toBe(true);
    expect(editor.state.doc.child(0).childCount).toBe(1);
    expect(editor.state.doc.child(0).child(0).child(1).type.name).toBe("taskList");
    expect(outdentSmart(editor)).toBe(true);
    expect(editor.state.doc.child(0).childCount).toBe(2);
  });
});

describe("callout indentation", () => {
  it("moves the whole box in 24px steps rather than adding inner padding", () => {
    expect(indentHTMLAttributes("callout", 2)).toEqual({ "data-indent": "2", style: "margin-left:48px;" });
    expect(indentHTMLAttributes("callout", 0)).toEqual({});
  });

  it("prioritizes the callout over enclosing bullet nesting for indent and outdent", () => {
    const calls: string[] = [];
    const editor = {
      isActive: (name: string) => ["callout", "listItem"].includes(name),
      chain: () => {
        const chain = {
          focus: () => chain,
          indent: () => { calls.push("indent callout"); return chain; },
          outdent: () => { calls.push("outdent callout"); return chain; },
          run: () => true,
        };
        return chain;
      },
    };
    expect(indentSmart(editor)).toBe(true);
    expect(outdentSmart(editor)).toBe(true);
    expect(calls).toEqual(["indent callout", "outdent callout"]);
  });

  it("keeps the filled and outline choices in saved document JSON", () => {
    for (const style of ["filled", "outline"]) {
      const doc = schema.nodeFromJSON({ type: "doc", content: [{ type: "callout", attrs: { emoji: "📖", tone: "blush", style }, content: [{ type: "paragraph", content: [{ type: "text", text: "Prayer" }] }] }] });
      const reopened = schema.nodeFromJSON(doc.toJSON()).child(0);
      expect(reopened.attrs).toMatchObject({ emoji: "📖", tone: "blush", style });
      expect(reopened.textContent).toBe("Prayer");
    }
  });

  it("keeps the grey tone in saved document JSON", () => {
    for (const style of ["filled", "outline"]) {
      const doc = schema.nodeFromJSON({ type: "doc", content: [{ type: "callout", attrs: { tone: "neutral", style }, content: [{ type: "paragraph", content: [{ type: "text", text: "Prayer" }] }] }] });
      const reopened = schema.nodeFromJSON(doc.toJSON()).child(0);
      expect(reopened.attrs).toMatchObject({ tone: "neutral", style });
      expect(reopened.textContent).toBe("Prayer");
    }
  });

  it("treats a callout saved before styles existed as filled", () => {
    const doc = schema.nodeFromJSON({ type: "doc", content: [{ type: "callout", content: [{ type: "paragraph", content: [{ type: "text", text: "Prayer" }] }] }] });
    expect(doc.child(0).attrs.style).toBe("filled");
  });

  it("keeps custom and removed icons plus indentation in document JSON", () => {
    for (const emoji of ["🌿", ""]) {
      const doc = schema.nodeFromJSON({ type: "doc", content: [{ type: "callout", attrs: { emoji, tone: "teal", indent: 2 }, content: [{ type: "paragraph", content: [{ type: "text", text: "Prayer" }] }] }] });
      const reopened = schema.nodeFromJSON(doc.toJSON()).child(0);
      expect(reopened.attrs).toMatchObject({ emoji, tone: "teal", indent: 2 });
      expect(reopened.textContent).toBe("Prayer");
    }
  });
});