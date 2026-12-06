export type Stage = "request" | "questions" | "review" | "brief";
export type Page = "workspace" | "archive" | "examples" | "guide";
export type Evidence = { start: number; end: number; quote: string };
export type Finding = {
  id: string;
  kind: string;
  text: string;
  fields: string[];
  related: string[];
  evidence: Evidence[];
  source: string;
  reason?: string;
  question?: string;
  priority?: number;
  sourceKind?: string;
};
export type Choice = {
  id: string;
  label: string;
  custom: boolean;
  open: boolean;
};
export type Question = {
  id: string;
  subject: string;
  title: string;
  reason: string;
  options: Choice[];
  related: string[];
  evidence: Evidence[];
  dependency: string | null;
  status: string;
  priority?: number;
};
export type Answer = { choice: string; custom: string; approved: boolean };
export type Resolved = Answer & {
  resolved: boolean;
  value: string;
  source: string;
};
export type Section = {
  id: string;
  title: string;
  body: string;
  source: string;
};
export type Model = {
  original: string;
  projectType: string;
  focus: string;
  warning: boolean;
  findings: Finding[];
  questions: Question[];
  answers: Record<string, Resolved>;
  sections: Section[];
  covered?: Record<
    string,
    { via: string; subject: string; value: string; approved: boolean }
  >;
};
export type State = {
  version: 2;
  id: string;
  stage: Stage;
  raw: string;
  model: Model | null;
  answers: Record<string, Answer>;
  idx: number;
  edits: Record<string, string>;
  generatedAnswers?: string;
};
export const newState = (): State => ({
  version: 2,
  id: crypto.randomUUID(),
  stage: "request",
  raw: "",
  model: null,
  answers: {},
  idx: 0,
  edits: {},
});
export const lengthOf = (s: string) => Array.from(s).length;
export const validation = (s: string) =>
  !s.trim()
    ? "Enter a project request to get started."
    : lengthOf(s) > 10000
      ? "Your request is over 10,000 characters. Shorten it before analysing."
      : "";
export function validModel(value: unknown): value is Model {
  const x = value as Model;
  return Boolean(
    x &&
      typeof x.original === "string" &&
      typeof x.focus === "string" &&
      Array.isArray(x.findings) &&
      Array.isArray(x.sections) &&
      x.answers &&
      typeof x.answers === "object" &&
      Array.isArray(x.questions) &&
      x.questions.every(
        (q) =>
          typeof q.title === "string" &&
          Array.isArray(q.options) &&
          [0, 4].includes(q.options.length) &&
          new Set(q.options.map((o) => o.id)).size === q.options.length &&
          q.options.every((o) => typeof o.label === "string") &&
          q.related?.length &&
          Array.isArray(q.evidence),
      ) &&
      x.findings.every(
        (f) => typeof f.text === "string" && Array.isArray(f.evidence) &&
          f.evidence.every(e => Number.isInteger(e.start) && Number.isInteger(e.end) && e.start >= 0 && e.end > e.start && e.end <= Array.from(x.original).length && Array.from(x.original).slice(e.start, e.end).join("") === e.quote) &&
          (!["Confirmed", "Unclear"].includes(f.kind) || f.evidence.length > 0) &&
          (f.kind !== "Missing" || f.evidence.length === 0),
      ) &&
      x.sections.every(
        (s) => typeof s.title === "string" && typeof s.body === "string",
      ),
  );
}
export function validState(s: unknown): s is State {
  const v = s as State;
  return Boolean(
    v &&
      v.version === 2 &&
      typeof v.id === "string" &&
      typeof v.raw === "string" &&
      ["request", "questions", "review", "brief"].includes(v.stage) &&
      v.answers &&
      v.edits &&
      (v.model ? validModel(v.model) : v.stage === "request"),
  );
}
export type Action =
  | { type: "patch"; patch: Partial<State> }
  | { type: "load"; state: State }
  | { type: "answer"; id: string; answer: Answer };
export function reducer(state: State, action: Action): State {
  if (action.type === "load") return action.state;
  if (action.type === "answer")
    return {
      ...state,
      answers: { ...state.answers, [action.id]: action.answer },
    };
  return { ...state, ...action.patch };
}
export function compactAnswers(answers: Record<string, Answer>) {
  return Object.fromEntries(
    Object.entries(answers).map(([k, a]) => [
      k,
      { choice: a.choice, custom: a.custom, approved: a.approved },
    ]),
  );
}
export function outputSections(state: State): Section[] {
  if (!state.model) return [];
  const sections = state.model.sections.map((s) =>
    Object.hasOwn(state.edits, s.id) && s.id !== "original"
      ? { ...s, body: state.edits[s.id], source: "User-edited" }
      : { ...s },
  );
  if (
    Object.keys(state.edits).length &&
    !Object.hasOwn(state.edits, "prompt")
  ) {
    const p = sections.find((s) => s.id === "prompt");
    const ids = [
      "overview",
      "requirements",
      "functional",
      "design",
      "technical",
      "content",
      "deliverables",
      "constraints",
      "acceptance",
      "clarifications",
      "open",
      "considerations",
    ];
    if (p)
      p.body =
        "Implement the agreed project below. Preserve exclusions, verify unapproved decisions with the client and leave unresolved choices open.\n\n" +
        ids
          .map((id) => sections.find((s) => s.id === id))
          .filter((s): s is Section => !!s)
          .map((s) => s.title + " [" + s.source + "]\n" + s.body)
          .join("\n\n");
  }
  return sections;
}
export const asText = (sections: Section[]) =>
  sections
    .map((s) => s.title + "\n" + s.source + "\n\n" + s.body)
    .join("\n\n──────────\n\n");
export const examples = [
  {
    title: "Storefront redesign",
    type: "E-commerce",
    icon: "store",
    tone: "sage",
    description: "An independent clothing brand",
    text: "We run an independent clothing brand called Fieldwork. Build a premium online store for our customers with a product catalogue, search and online payments. We will supply product photos. No customer accounts are required. Maybe add a wishlist later. We would like to launch quickly.",
  },
  {
    title: "Appointment booking",
    type: "Service platform",
    icon: "calendar",
    tone: "sky",
    description: "A neighbourhood design studio",
    text: "Our design studio needs a booking website for consultation appointments. Visitors should choose a date and receive a reminder. We prefer a clean design. No online payments. The studio will provide all copy. The first version is complete when staff can see every confirmed appointment.",
  },
  {
    title: "Team dashboard",
    type: "Web application",
    icon: "panels",
    tone: "lilac",
    description: "An internal tool for project teams",
    text: "Build a web app for our project teams to track tasks, owners and due dates. The dashboard must show weekly reports. No external integrations. We prefer React. Maybe include notifications if the budget allows. Delivery is due in four weeks.",
  },
] as const;
export type Example = (typeof examples)[number];
export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const input = document.createElement("textarea");
    input.value = text;
    input.style.position = "fixed";
    input.style.left = "-9999px";
    document.body.appendChild(input);
    const previous = document.activeElement as HTMLElement | null;
    input.select();
    const ok = document.execCommand("copy");
    input.remove();
    previous?.focus();
    if (!ok) throw Error("Clipboard unavailable. Use Download instead.");
  }
}
