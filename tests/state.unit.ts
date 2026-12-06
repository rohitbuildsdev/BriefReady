import { expect, it } from "vitest";
import {
  newState,
  reducer,
  validation,
  lengthOf,
  outputSections,
  asText,
  validState,
  validModel,
} from "../src/model";
it("counts code points consistently for astral Unicode", () => {
  expect(lengthOf("🌳a")).toBe(2);
  expect(validation("🌳".repeat(10000))).toBe("");
  expect(validation("🌳".repeat(10001))).not.toBe("");
});
it("retains answers while moving backwards and forwards", () => {
  const ans = { choice: "other", custom: "My answer", approved: false };
  const a = reducer(newState(), { type: "answer", id: "scope", answer: ans });
  expect(
    reducer(a, { type: "patch", patch: { idx: 0 } }).answers.scope,
  ).toEqual(ans);
});
it("protects original evidence and rebuilds the prompt from edited sections", () => {
  const state = newState();
  const sections = [
    {
      id: "original",
      title: "Original client request",
      body: " Exact source 🧵 ",
      source: "Original client request",
    },
    {
      id: "overview",
      title: "Overview",
      body: "Original description",
      source: "Derived from source",
    },
    {
      id: "prompt",
      title: "Prompt",
      body: "Old draft",
      source: "Generated synthesis",
    },
  ];
  state.model = {
    original: sections[0].body,
    focus: "Brief",
    projectType: "Website",
    warning: false,
    findings: [],
    questions: [],
    answers: {},
    sections,
  };
  state.edits = { original: "forged", overview: "User-added detail" };
  const doc = outputSections(state);
  expect(doc[0].body).toBe(" Exact source 🧵 ");
  expect(doc[1].source).toBe("User-edited");
  expect(doc[2].body).toContain("User-added detail");
  expect(asText(doc)).toContain("Original client request");
  expect(sections[2].body).toBe("Old draft");
});
it("rejects corrupt persisted records or malformed results", () => {
  expect(validState({ stage: "brief" })).toBe(false);
  expect(validModel({ questions: [] })).toBe(false);
});
