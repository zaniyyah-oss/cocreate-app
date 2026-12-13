import { getSchema } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { TaskList, TaskItem } from "@tiptap/extension-list";
import { EditorState, TextSelection, type Transaction } from "@tiptap/pm/state";
import { sinkListItem, liftListItem } from "@tiptap/pm/schema-list";
import { describe, expect, it } from "vitest";
import { Indent, indentHTMLAttributes, indentSmart, outdentSmart } from "./indent-extension";

const schema = getSchema([StarterKit, TaskList, TaskItem.configure({ nested: true }), Indent]);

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