import React, { useEffect, useReducer, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Shirt,
  LayoutDashboard,
  FolderClosed,
  LayoutGrid,
  BookOpen,
  Monitor,
  FilePenLine,
  Workflow,
  ListChecks,
  FileText,
  ScanLine,
  Store,
  CalendarDays,
  PanelsTopLeft,
  Sparkles,
  LockKeyhole,
  RotateCcw,
  SlidersHorizontal,
  Check,
  Copy,
  Download,
  Save,
  Pencil,
  ChevronDown,
  Menu,
  X,
  Plus,
  FolderOpen,
  FileCheck2,
  Trash2,
  Info,
  Grid2X2,
  type LucideIcon,
} from "lucide-react";
import {
  asText,
  compactAnswers,
  copyText,
  examples,
  lengthOf,
  newState,
  outputSections,
  reducer,
  validState,
  validation,
  type Answer,
  type Example,
  type Model,
  type Page,
  type Question,
  type Stage,
  type State,
} from "./model";
import { processRequest } from "./engine";
import "./style.css";

const SESSION = "briefready.session.v2",
  ARCHIVE = "briefready.archive.v2";
type Saved = { id: string; at: string; state: State };
const readSession = () => {
  try {
    const val = JSON.parse(sessionStorage.getItem(SESSION) || "null");
    return validState(val) ? val : newState();
  } catch {
    return newState();
  }
};
const readArchive = (): Saved[] => {
  try {
    const value = JSON.parse(localStorage.getItem(ARCHIVE) || "[]");
    return Array.isArray(value)
      ? value.filter(
          (s) => s && validState(s.state) && s.state.stage === "brief",
        )
      : [];
  } catch {
    return [];
  }
};
const titles: Record<Page, string> = {
  workspace: "Workspace",
  archive: "Saved briefs",
  examples: "Example library",
  guide: "Workspace guide",
};
const steps: { id: Stage; title: string; sub: string; icon: LucideIcon }[] = [
  {
    id: "request",
    title: "Capture request",
    sub: "Start with the client’s own words.",
    icon: FilePenLine,
  },
  {
    id: "questions",
    title: "Clarify scope",
    sub: "Resolve the details that matter.",
    icon: SlidersHorizontal,
  },
  {
    id: "review",
    title: "Review decisions",
    sub: "Check what’s agreed and open.",
    icon: ListChecks,
  },
  {
    id: "brief",
    title: "Generate brief",
    sub: "Edit, copy and export your brief.",
    icon: FileCheck2,
  },
];
const stageIndex = (s: Stage) => steps.findIndex((v) => v.id === s);
function Brand() {
  return (
    <div className="brand">
      <img width="34" height="34" src="./mark.svg" alt="" />
      <span>BriefReady</span>
    </div>
  );
}

function Modal({
  title,
  children,
  onClose,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => d?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={onClose}
      aria-labelledby="dialog-title"
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="modal-box">
        <div className="row between">
          <h2 id="dialog-title">{title}</h2>
          <button
            className="square"
            aria-label="Close dialog"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
function Examples({
  onSelect,
  full = false,
}: {
  onSelect: (e: Example) => void;
  full?: boolean;
}) {
  return (
    <div className={"examples-grid " + (full ? "full" : "")}>
      {examples.map((e) => {
        const Icon =
          e.icon === "store"
            ? Store
            : e.icon === "calendar"
              ? CalendarDays
              : PanelsTopLeft;
        return (
          <button
            className={"example " + e.tone}
            key={e.title}
            onClick={() => onSelect(e)}
          >
            <span className="sample-art" aria-hidden="true">
              <span className="sample-grid" />
              <span className="art-back" />
              <span className="mini-window">
                <span className="mini-top">
                  <i />
                  <i />
                  <i />
                  <b />
                </span>
                {e.icon === "store" ? (
                  <span className="mini-store">
                    <span className="mini-shirt">
                      <Shirt />
                    </span>
                    <span className="mini-copy">
                      <i />
                      <i />
                      <i />
                      <b />
                    </span>
                  </span>
                ) : e.icon === "calendar" ? (
                  <span className="mini-cal">
                    <span className="cal-line" />
                    <span className="dates">
                      {Array.from({ length: 14 }, (_, i) => (
                        <i key={i} />
                      ))}
                    </span>
                  </span>
                ) : (
                  <span className="mini-board">
                    {[1, 2, 3].map((n) => (
                      <span key={n}>
                        <b />
                        <i />
                        <i />
                      </span>
                    ))}
                  </span>
                )}
              </span>
            </span>
            <span className="sample-info">
              <span className="sample-type">
                <Icon size={12} />
                {e.type}
              </span>
              <strong>{e.title}</strong>
              {full && <small>{e.description}</small>}
            </span>
          </button>
        );
      })}
    </div>
  );
}
function WorkflowPanel({ s }: { s: State }) {
  const active = stageIndex(s.stage);
  return (
    <aside className="panel workflow">
      <div className="panel-heading">
        <span className="heading-icon small">
          <Workflow size={18} />
        </span>
        <h2>Your workflow</h2>
      </div>
      <ol>
        {steps.map((step, i) => (
          <li
            key={step.id}
            aria-current={i === active ? "step" : undefined}
            className={i === active ? "current" : i < active ? "complete" : ""}
          >
            <span className="step-node">
              {i < active ? <Check size={16} /> : <step.icon size={16} />}
            </span>
            <div>
              <strong>{step.title}</strong>
              <small>{step.sub}</small>
            </div>
            {i === active && (
              <span className="current-dot" aria-hidden="true" />
            )}
          </li>
        ))}
      </ol>
    </aside>
  );
}
function EvidenceList({ q }: { q: Question }) {
  return (
    <details className="evidence">
      <summary>
        <FileText size={15} />{" "}
        {q.dependency ? "Source and previous decision" : "View source evidence"}
        <ChevronDown size={15} />
      </summary>
      {q.dependency && <p>Follow-up to your answer about shared ownership.</p>}
      {q.evidence.map((e, i) => (
        <blockquote key={i}>
          {e.quote}
          <small>
            Original request · characters {e.start}–{e.end}
          </small>
        </blockquote>
      ))}
    </details>
  );
}
function App() {
  const [s, dispatch] = useReducer(reducer, undefined, readSession);
  const [page, setPage] = useState<Page>("workspace"),
    [menu, setMenu] = useState(false);
  const [busy, setBusy] = useState(""),
    [err, setErr] = useState(""),
    [toast, setToast] = useState("");
  const [saved, setSaved] = useState<Saved[]>(readArchive);
  const [dialog, setDialog] = useState<{
    title: string;
    body?: string;
    ok?: string;
    action?: () => void;
  } | null>(null);
  const [pick, setPick] = useState(false),
    [sectionId, setSectionId] = useState("overview");
  const [edit, setEdit] = useState<string | null>(null),
    [storageIssue, setStorageIssue] = useState(false);
  const [reviewFilter, setReviewFilter] = useState("decisions");
  const editor = useRef<HTMLTextAreaElement>(null),
    main = useRef<HTMLElement>(null),
    processing = useRef(false);
  const stage = s.stage,
    model = s.model,
    selected = model?.questions[Math.min(s.idx, model.questions.length - 1)];
  const sections = outputSections(s),
    viewSection = sections.find((x) => x.id === sectionId) ?? sections[0];
  const currentText = edit ?? viewSection?.body ?? "";
  const dirty = edit !== null && edit !== viewSection?.body;
  useEffect(() => {
    try {
      sessionStorage.setItem(SESSION, JSON.stringify(s));
      setStorageIssue(false);
    } catch {
      setStorageIssue(true);
    }
  }, [s]);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(""), 3500);
    return () => clearTimeout(id);
  }, [toast]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  useEffect(() => {
    document.title = titles[page] + " · BriefReady";
  }, [page]);
  useEffect(() => {
    if (menu) document.getElementById("mobile-close")?.focus();
  }, [menu]);
  const patch = (patch: Partial<State>) => dispatch({ type: "patch", patch });
  function guard(fn: () => void) {
    if (dirty) {
      setDialog({
        title: "Discard unsaved section edits?",
        body: "Save the section to keep your changes, or discard this edit to continue.",
        ok: "Discard edits",
        action: () => {
          setEdit(null);
          fn();
        },
      });
    } else fn();
  }
  function pageTo(p: Page) {
    guard(() => {
      setPage(p);
      setMenu(false);
      setEdit(null);
      setErr("");
      window.scrollTo(0, 0);
    });
  }
  function editStage(st: Stage, i = 0) {
    guard(() => {
      setPage("workspace");
      patch({ stage: st, idx: i });
      setEdit(null);
      setErr("");
      window.scrollTo(0, 0);
    });
  }
  function replaceWork(fn: () => void) {
    if (s.raw.trim() || edit !== null) {
      setDialog({
        title: "Replace the current request?",
        body: "This starts a fresh discovery session. Briefs saved to the archive stay available.",
        ok: "Replace request",
        action: fn,
      });
    } else fn();
  }
  function loadExample(e: Example) {
    setPick(false);
    replaceWork(() => {
      dispatch({ type: "load", state: { ...newState(), raw: e.text } });
      setPage("workspace");
      setEdit(null);
      setErr("");
      window.scrollTo(0, 0);
      setTimeout(() => editor.current?.focus(), 20);
    });
  }
  const reset = () =>
    replaceWork(() => {
      dispatch({ type: "load", state: newState() });
      setPage("workspace");
      setErr("");
      setEdit(null);
      window.scrollTo(0, 0);
    });
  function changeRaw(raw: string) {
    patch({ raw, model: null, answers: {}, edits: {}, idx: 0 });
    setErr("");
  }
  async function handleEngine(
    destination: Stage,
    advance = false,
    startIdx?: number,
    resetEdits = false,
  ) {
    if (processing.current) return;
    const v = validation(s.raw);
    if (v) {
      setErr(v);
      editor.current?.focus();
      return;
    }
    setErr("");
    setBusy(
      destination === "brief"
        ? "Preparing your brief…"
        : "Analysing your request…",
    );
    processing.current = true;
    try {
      const result = await processRequest(
        s.raw,
        s.answers,
        destination === "brief",
        setBusy,
      );
      let next = destination;
      let index = startIdx ?? s.idx;
      if (destination === "questions" && !result.questions.length)
        next = "review";
      if (advance && selected) {
        const oldIndex = result.questions.findIndex(
          (q) => q.id === selected.id,
        );
        index = oldIndex + 1;
        if (index >= result.questions.length) next = "review";
      }
      if (next === "brief") {
        setSectionId("overview");
        setEdit(null);
      }
      patch({
        model: result,
        stage: next,
        answers: result.answers,
        ...(next === "brief"
          ? { generatedAnswers: JSON.stringify(compactAnswers(result.answers)) }
          : {}),
        ...(resetEdits ? { edits: {} } : {}),
        idx: Math.max(0, Math.min(index, result.questions.length - 1)),
      });
      if (next !== stage || advance) {
        window.scrollTo(0, 0);
        requestAnimationFrame(() =>
          document
            .getElementById("stage-title")
            ?.focus({ preventScroll: true }),
        );
      }
    } catch (e) {
      setErr(
        e instanceof Error ? e.message : "Unable to finish. Please retry.",
      );
    } finally {
      setBusy("");
      processing.current = false;
    }
  }
  function generate() {
    const signature = JSON.stringify(compactAnswers(s.answers));
    if (Object.keys(s.edits).length && s.generatedAnswers !== signature) {
      setDialog({
        title: "Rebuild edited sections?",
        body: "Your answers have changed. Generating a fresh brief replaces manual section edits with the updated decisions. Your previously archived copy stays available.",
        ok: "Rebuild brief",
        action: () => void handleEngine("brief", false, undefined, true),
      });
    } else void handleEngine("brief");
  }
  function answer(q: Question, change: Partial<Answer>) {
    const prev = s.answers[q.id] ?? { choice: "", custom: "", approved: false };
    dispatch({
      type: "answer",
      id: q.id,
      answer: { ...prev, ...change, approved: change.approved ?? false },
    });
    // A dependent answer belongs only to the branch that introduced it.
    if (change.choice && change.choice !== prev.choice && model) {
      const next = {
        ...s.answers,
        [q.id]: { ...prev, ...change, approved: false },
      };
      for (const child of model.questions.filter(
        (it) => it.dependency === q.id,
      ))
        delete next[child.id];
      patch({ answers: next });
    }
    setErr("");
  }
  function archive() {
    const item = { id: s.id, at: new Date().toISOString(), state: s };
    const list = [item, ...saved.filter((v) => v.id !== s.id)];
    try {
      localStorage.setItem(ARCHIVE, JSON.stringify(list));
      setSaved(list);
      setToast("Brief saved to this device.");
    } catch {
      setErr(
        "Device storage is full or unavailable. Download the brief to keep it.",
      );
    }
  }
  function deleteSaved(id: string) {
    setDialog({
      title: "Remove this saved brief?",
      body: "This removes the archived copy from this device.",
      ok: "Remove brief",
      action: () => {
        const list = saved.filter((v) => v.id !== id);
        try {
          localStorage.setItem(ARCHIVE, JSON.stringify(list));
          setSaved(list);
          setToast("Saved copy removed.");
        } catch {
          setErr("The saved copy could not be removed.");
        }
      },
    });
  }
  async function copy(text: string) {
    try {
      await copyText(text);
      setToast("Copied to clipboard.");
    } catch (e) {
      setErr((e as Error).message);
    }
  }
  function download() {
    const file = new Blob([asText(sections)], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = "BriefReady-project-brief.txt";
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 2500);
  }
  const questionCount = model?.questions.length ?? 0;
  const answered =
    model?.questions.filter((q) => s.answers[q.id]?.choice).length ?? 0;
  function NavButton({
    target,
    label,
    icon: Icon,
  }: {
    target: Page;
    label: string;
    icon: LucideIcon;
  }) {
    return (
      <button
        className={"nav-item " + (page === target ? "active" : "")}
        aria-current={page === target ? "page" : undefined}
        onClick={() => pageTo(target)}
        disabled={!!busy}
      >
        <Icon size={18} />
        {label}
        {target === "archive" && saved.length > 0 && (
          <small>{saved.length}</small>
        )}
      </button>
    );
  }
  const sidebar = (
    <>
      <div className="side-top">
        <Brand />
        <button
          id="mobile-close"
          className="square mobile-close"
          aria-label="Close navigation"
          onClick={() => setMenu(false)}
        >
          <X size={19} />
        </button>
      </div>
      <nav aria-label="Main navigation">
        <div className="nav-label">Workspace</div>
        <NavButton target="workspace" label="Overview" icon={LayoutDashboard} />
        <NavButton target="archive" label="Saved briefs" icon={FolderClosed} />
        <div className="nav-label secondary">Resources</div>
        <NavButton
          target="examples"
          label="Example library"
          icon={LayoutGrid}
        />
        <NavButton target="guide" label="Workspace guide" icon={BookOpen} />
      </nav>
      <div className="sidebar-foot">
        <span className="device-monogram">
          <Monitor size={20} />
        </span>
        <div>
          <strong>Local workspace</strong>
          <small>Personal device</small>
        </div>
      </div>
    </>
  );
  return (
    <div className="app-shell">
      <a className="skip" href="#main">
        Skip to workspace
      </a>
      <aside className="sidebar">{sidebar}</aside>
      {menu && (
        <Modal title="Navigation" onClose={() => setMenu(false)}>
          <div className="mobile-nav">
            <nav>
              {(["workspace", "archive", "examples", "guide"] as Page[]).map(
                (p) => (
                  <button key={p} onClick={() => pageTo(p)}>
                    {titles[p]}
                  </button>
                ),
              )}
            </nav>
          </div>
        </Modal>
      )}
      <div className="canvas">
        <header className="topbar">
          <div className="crumb">
            <button
              className="mobile-menu square"
              aria-label="Open navigation"
              onClick={() => setMenu(true)}
              disabled={!!busy}
            >
              <Menu size={20} />
            </button>
            <Grid2X2 size={16} />
            <span>Studio</span>
            <span className="slash">/</span>
            <strong>{page === "workspace" ? "Overview" : titles[page]}</strong>
          </div>
          <div className="engine-pill">
            <span className="live-dot" />
            Local engine
          </div>
        </header>
        <main id="main" tabIndex={-1} ref={main} className="main">
          {storageIssue && (
            <p className="notice">
              Your browser can’t save the current session. Download the finished
              brief before closing this tab.
            </p>
          )}
          {err && (
            <div role="alert" className="error">
              <Info size={16} />
              <span>{err}</span>
              <button aria-label="Dismiss message" onClick={() => setErr("")}>
                <X size={16} />
              </button>
            </div>
          )}
          {busy && (
            <div className="busy" role="status">
              <span className="spinner" />
              {busy}
              <button
                onClick={() =>
                  window.dispatchEvent(new Event("briefready:cancel"))
                }
              >
                Cancel
              </button>
            </div>
          )}
          <div inert={!!busy} aria-busy={!!busy}>
            {page === "workspace" && stage === "request" && (
              <>
                <section className="hero">
                  <div className="hero-content">
                    <div className="eyebrow hero-kicker">
                      <span />
                      Discovery studio
                    </div>
                    <h1>
                      Brief workspace<span>.</span>
                    </h1>
                    <p>
                      Turn a raw client request into a clear, build-ready brief.
                    </p>
                  </div>
                </section>
                <div className="capture-grid">
                  <section className="panel capture">
                    <div className="card-head">
                      <div className="panel-heading">
                        <span className="heading-icon">
                          <FilePenLine size={20} />
                        </span>
                        <h2>
                          <label htmlFor="request">Project request</label>
                        </h2>
                      </div>
                      <button
                        className="btn ghost small-btn"
                        disabled={!!busy}
                        onClick={() => setPick(true)}
                      >
                        <Sparkles size={14} />
                        Use an example
                      </button>
                    </div>
                    <p className="sub">
                      Paste the original message from your client to get
                      started.
                    </p>
                    <div className="input-wrap">
                      <textarea
                        id="request"
                        ref={editor}
                        disabled={!!busy}
                        value={s.raw}
                        onChange={(e) => changeRaw(e.target.value)}
                        onPaste={(e) => {
                          const t = e.clipboardData.getData("text/plain");
                          if (t.includes("\r")) {
                            e.preventDefault();
                            const el = e.currentTarget;
                            const normalized = s.raw.replace(/\r\n?/g, "\n");
                            changeRaw(
                              normalized.slice(0, el.selectionStart) +
                                t +
                                normalized.slice(el.selectionEnd),
                            );
                          }
                        }}
                        placeholder={
                          "e.g. “We need a modern website for our studio with a portfolio, a contact form, and a way for clients to book a call…”"
                        }
                        aria-describedby="privacy count"
                        onKeyDown={(e) => {
                          if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                            e.preventDefault();
                            void handleEngine("questions", false, 0);
                          }
                        }}
                      />
                      <div className="input-meta">
                        <span className="mono" id="count">
                          {lengthOf(s.raw).toLocaleString()} / 10,000
                        </span>
                        {!!s.raw && (
                          <button
                            className="link-btn"
                            disabled={!!busy}
                            onClick={() => {
                              changeRaw("");
                              editor.current?.focus();
                            }}
                          >
                            <RotateCcw size={12} />
                            Clear
                          </button>
                        )}
                      </div>
                    </div>
                    {lengthOf(s.raw) > 9000 && (
                      <p className="notice">
                        {lengthOf(s.raw) > 10000
                          ? "Over the 10,000-character limit."
                          : "Approaching the 10,000-character limit."}
                      </p>
                    )}
                    <div className="capture-footer">
                      <span className="privacy" id="privacy">
                        <LockKeyhole size={14} />
                        Private on this device
                      </span>
                      <button
                        className="btn primary"
                        disabled={!!busy}
                        onClick={() => void handleEngine("questions", false, 0)}
                      >
                        <ScanLine size={16} />
                        Analyse request
                      </button>
                    </div>
                  </section>
                  <WorkflowPanel s={s} />
                </div>
                <section className="gallery">
                  <div className="gallery-head">
                    <div>
                      <h2>Example requests</h2>
                      <p>Explore the workflow with a sample project.</p>
                    </div>
                    <button
                      className="all-link"
                      onClick={() => pageTo("examples")}
                    >
                      View library
                    </button>
                  </div>
                  <Examples onSelect={loadExample} />
                </section>
              </>
            )}
            {page === "workspace" &&
              stage === "questions" &&
              model &&
              selected && (
                <>
                  <div className="page-title">
                    <div className="eyebrow">
                      <span />
                      Guided discovery
                    </div>
                    <h1 id="stage-title" tabIndex={-1}>
                      Clarify scope<span>.</span>
                    </h1>
                    <p>Choose the answer that best reflects the project.</p>
                  </div>
                  <div className="capture-grid question-layout">
                    <section className="panel question">
                      <div className="row between">
                        <span className="eyebrow">
                          Question {s.idx + 1} of {questionCount}
                        </span>
                        <span className="muted meta">{answered} answered</span>
                      </div>
                      <progress
                        value={answered}
                        max={questionCount}
                        aria-label="Questions answered"
                      />
                      <h2>{selected.title}</h2>
                      <p className="sub">{selected.reason}</p>
                      <fieldset disabled={!!busy}>
                        <legend className="sr-only">Choose one answer</legend>
                        {selected.options.map((o, i) => (
                          <label
                            className={
                              "choice " +
                              (s.answers[selected.id]?.choice === o.id
                                ? "chosen"
                                : "")
                            }
                            key={selected.id + o.id}
                          >
                            <input
                              type="radio"
                              name={selected.id}
                              value={o.id}
                              checked={s.answers[selected.id]?.choice === o.id}
                              onChange={() =>
                                answer(selected, { choice: o.id, custom: "" })
                              }
                            />
                            <span className="option-letter" aria-hidden="true">
                              {String.fromCharCode(65 + i)}
                            </span>
                            <span>{o.label}</span>
                            <span className="radio-dot" />
                          </label>
                        ))}
                      </fieldset>
                      {s.answers[selected.id]?.choice === "other" && (
                        <label className="field">
                          Custom details <small>(optional)</small>
                          <textarea
                            value={s.answers[selected.id]?.custom ?? ""}
                            onChange={(e) => {
                              if (lengthOf(e.target.value) <= 2000)
                                answer(selected, { custom: e.target.value });
                            }}
                            placeholder="Leave blank to keep this decision open."
                            disabled={!!busy}
                          />
                        </label>
                      )}
                      <EvidenceList q={selected} />
                      <div className="action-row">
                        <button
                          className="btn ghost"
                          disabled={!!busy}
                          onClick={() =>
                            s.idx
                              ? editStage("questions", s.idx - 1)
                              : editStage("request")
                          }
                        >
                          Back
                        </button>
                        <button
                          className="text-btn"
                          disabled={!!busy}
                          onClick={() => void handleEngine("review")}
                        >
                          Review now
                        </button>
                        <button
                          className="btn primary"
                          disabled={!!busy || !s.answers[selected.id]?.choice}
                          onClick={() => void handleEngine("questions", true)}
                        >
                          {s.idx + 1 === questionCount
                            ? "Review answers"
                            : "Next question"}
                        </button>
                      </div>
                    </section>
                    <WorkflowPanel s={s} />
                  </div>
                </>
              )}
            {page === "workspace" && stage === "review" && model && (
              <>
                <div className="page-title">
                  <div className="eyebrow">
                    <span />
                    Clarification review
                  </div>
                  <h1 id="stage-title" tabIndex={-1}>
                    Review decisions<span>.</span>
                  </h1>
                  <p>
                    Check the source, your clarifications and the questions
                    still open.
                  </p>
                </div>
                <section className="panel wide-panel">
                  <div className="review-top">
                    <div>
                      <span className="eyebrow">{model.projectType}</span>
                      <h2>Discovery summary</h2>
                    </div>
                    <button
                      disabled={!!busy}
                      className="btn primary"
                      onClick={generate}
                    >
                      <FileCheck2 size={16} />
                      Generate brief
                    </button>
                  </div>
                  <div className="tabs">
                    <button
                      className={reviewFilter === "decisions" ? "on" : ""}
                      onClick={() => setReviewFilter("decisions")}
                    >
                      Decisions ({questionCount})
                    </button>
                    <button
                      className={reviewFilter === "source" ? "on" : ""}
                      onClick={() => setReviewFilter("source")}
                    >
                      Original evidence
                    </button>
                  </div>
                  {reviewFilter === "decisions" ? (
                    <div>
                      {Object.values(model.covered ?? {}).map((c) => (
                        <div className="review-item" key={c.via + c.subject}>
                          <span className="status green">
                            Covered by another answer
                          </span>
                          <h3>{c.subject}</h3>
                          <p>{c.value}</p>
                          <button
                            className="link-btn"
                            onClick={() =>
                              editStage(
                                "questions",
                                model.questions.findIndex(
                                  (q) => q.id === c.via,
                                ),
                              )
                            }
                          >
                            Review linked answer
                          </button>
                        </div>
                      ))}
                      {!questionCount && (
                        <p className="sub">
                          No clarification question was identified. Review the
                          evidence and generate your brief.
                        </p>
                      )}
                      {model.questions.map((q, i) => {
                        const a = model.answers[q.id];
                        return (
                          <div className="review-item" key={q.id}>
                            <div className="row between">
                              <span
                                className={
                                  "status " + (a?.resolved ? "green" : "")
                                }
                              >
                                {a?.resolved ? "Clarified" : "Open decision"}
                              </span>
                              <button
                                className="link-btn"
                                disabled={!!busy}
                                onClick={() => editStage("questions", i)}
                              >
                                <Pencil size={13} />
                                {a ? "Change answer" : "Answer"}
                              </button>
                            </div>
                            <h3>{q.title}</h3>
                            <p>{a?.value ?? "No answer recorded."}</p>
                            {a?.resolved && (
                              <label className="approval">
                                <input
                                  type="checkbox"
                                  disabled={!!busy}
                                  checked={!!s.answers[q.id]?.approved}
                                  onChange={(e) =>
                                    answer(q, { approved: e.target.checked })
                                  }
                                />
                                Client confirmed this clarification
                              </label>
                            )}
                            <EvidenceList q={q} />
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div>
                      <p className="sub">
                        Client wording is preserved with verified character
                        offsets.
                      </p>
                      {model.findings
                        .filter((f) => f.evidence.length > 0)
                        .map((f) => (
                          <div key={f.id} className="review-item">
                            <span className="status">{f.kind}</span>
                            {f.evidence.map((e, i) => (
                              <blockquote key={i}>
                                {e.quote}
                                <small>
                                  Characters {e.start}–{e.end}
                                </small>
                              </blockquote>
                            ))}
                          </div>
                        ))}
                    </div>
                  )}
                </section>
              </>
            )}
            {page === "workspace" &&
              stage === "brief" &&
              model &&
              viewSection && (
                <>
                  <div className="page-title brief-title">
                    <div>
                      <div className="eyebrow">
                        <span />
                        Brief workspace
                      </div>
                      <h1 id="stage-title" tabIndex={-1}>
                        Project brief<span>.</span>
                      </h1>
                      <p>
                        {model.projectType} · {sections.length} sections
                      </p>
                    </div>
                    <div className="toolbar">
                      <button
                        className="btn ghost"
                        disabled={dirty}
                        onClick={download}
                      >
                        <Download size={15} />
                        Download
                      </button>
                      <button
                        className="btn ghost"
                        disabled={dirty}
                        onClick={() => copy(asText(sections))}
                      >
                        <Copy size={15} />
                        Copy brief
                      </button>
                      <button
                        className="btn primary"
                        disabled={dirty}
                        onClick={archive}
                      >
                        <Save size={15} />
                        Save brief
                      </button>
                    </div>
                  </div>
                  <div className="document-grid">
                    <nav className="panel doc-nav" aria-label="Brief sections">
                      <div className="eyebrow">Contents</div>
                      {sections.map((v) => (
                        <button
                          className={v.id === viewSection.id ? "on" : ""}
                          key={v.id}
                          aria-current={
                            v.id === viewSection.id ? "true" : undefined
                          }
                          onClick={() =>
                            guard(() => {
                              setSectionId(v.id);
                              setEdit(null);
                            })
                          }
                        >
                          {v.title}
                        </button>
                      ))}
                    </nav>
                    <section className="panel paper">
                      <label className="mobile-section">
                        Brief section
                        <select
                          aria-label="Brief section"
                          value={viewSection.id}
                          onChange={(e) => {
                            const id = e.target.value;
                            guard(() => {
                              setSectionId(id);
                              setEdit(null);
                            });
                          }}
                        >
                          {sections.map((v) => (
                            <option key={v.id} value={v.id}>
                              {v.title}
                            </option>
                          ))}
                        </select>
                      </label>
                      <span className="eyebrow">{viewSection.source}</span>
                      <h2>{viewSection.title}</h2>
                      <div className="section-actions">
                        <button
                          className="btn ghost small-btn"
                          disabled={dirty}
                          onClick={() => copy(viewSection.body)}
                        >
                          <Copy size={14} />
                          Copy section
                        </button>
                        {viewSection.id !== "original" && edit === null && (
                          <button
                            className="btn ghost small-btn"
                            onClick={() => setEdit(viewSection.body)}
                          >
                            <Pencil size={14} />
                            Edit section
                          </button>
                        )}
                      </div>
                      {edit !== null ? (
                        <div>
                          <label className="field">
                            Section text
                            <textarea
                              className="doc-edit"
                              value={edit}
                              onChange={(e) => setEdit(e.target.value)}
                            />
                          </label>
                          <div className="action-row">
                            <span className="meta muted">
                              {dirty ? "Unsaved changes" : "Editing section"}
                            </span>
                            <button
                              className="btn ghost"
                              onClick={() => guard(() => setEdit(null))}
                            >
                              Cancel
                            </button>
                            <button
                              className="btn primary"
                              onClick={() => {
                                patch({
                                  edits: {
                                    ...s.edits,
                                    [viewSection.id]: currentText,
                                  },
                                });
                                setEdit(null);
                                setToast("Section updated.");
                              }}
                            >
                              Save section
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="paper-body">{viewSection.body}</div>
                      )}
                      {viewSection.id === "requirements" && (
                        <details className="evidence">
                          <summary>
                            <LockKeyhole size={14} />
                            Immutable source quotations
                            <ChevronDown size={14} />
                          </summary>
                          {model.findings
                            .filter((f) => f.evidence.length > 0)
                            .map((f) => (
                              <blockquote key={f.id}>
                                {f.evidence.map((e) => e.quote).join("\n")}
                                <small>
                                  {f.kind} ·{" "}
                                  {f.evidence
                                    .map((e) => e.start + "–" + e.end)
                                    .join(", ")}
                                </small>
                              </blockquote>
                            ))}
                        </details>
                      )}
                      <div className="doc-foot">
                        <button
                          className="link-btn"
                          onClick={() => editStage("review")}
                        >
                          <ListChecks size={15} />
                          Review answers
                        </button>
                        <button className="link-btn" onClick={reset}>
                          <Plus size={15} />
                          New request
                        </button>
                      </div>
                    </section>
                  </div>
                </>
              )}
            {page === "examples" && (
              <>
                <div className="page-title">
                  <div className="eyebrow">
                    <span />
                    Resources
                  </div>
                  <h1>
                    Example library<span>.</span>
                  </h1>
                  <p>
                    Choose a sample request to open it in the editor. You can
                    change every word.
                  </p>
                </div>
                <Examples full onSelect={loadExample} />
              </>
            )}
            {page === "archive" && (
              <>
                <div className="page-title">
                  <div className="eyebrow">
                    <span />
                    On this device
                  </div>
                  <h1>
                    Saved briefs<span>.</span>
                  </h1>
                  <p>Open a project brief you’ve saved in this browser.</p>
                </div>
                <div className="panel archive">
                  {saved.length ? (
                    saved.map((item) => (
                      <div className="archive-row" key={item.id}>
                        <span className="heading-icon">
                          <FileText size={19} />
                        </span>
                        <div>
                          <h3>{item.state.model?.focus}</h3>
                          <small>
                            {item.state.model?.projectType} ·{" "}
                            {new Date(item.at).toLocaleDateString()}
                          </small>
                        </div>
                        <button
                          className="btn ghost small-btn"
                          onClick={() => {
                            const open = () => {
                              dispatch({ type: "load", state: item.state });
                              setEdit(null);
                              setPage("workspace");
                              setSectionId("overview");
                            };
                            if (s.id !== item.id && s.raw.trim())
                              replaceWork(open);
                            else open();
                          }}
                        >
                          Open brief
                        </button>
                        <button
                          className="square"
                          aria-label={
                            "Remove saved brief " + item.state.model?.focus
                          }
                          onClick={() => deleteSaved(item.id)}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    ))
                  ) : (
                    <div className="empty">
                      <FolderOpen size={32} />
                      <h2>No saved briefs yet</h2>
                      <p>
                        Use “Save brief” in a finished project to keep a copy
                        here.
                      </p>
                      <button
                        className="btn primary"
                        onClick={() => pageTo("workspace")}
                      >
                        Open workspace
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
            {page === "guide" && (
              <>
                <div className="page-title">
                  <div className="eyebrow">
                    <span />
                    Resources
                  </div>
                  <h1>
                    Workspace guide<span>.</span>
                  </h1>
                  <p>Clarify before you create.</p>
                </div>
                <section className="panel guide">
                  {[
                    [
                      "How discovery works",
                      "Paste a client message. The local, rule-based engine finds scope signals, contradictory wording and missing decisions in English. Each question uses details from your request. Complex or unusual phrasing may need manual review.",
                    ],
                    [
                      "Answering and approval",
                      "Pick one of four choices. “Other / not decided yet” accepts an optional custom answer. Open the review at any time. Mark “Client confirmed” only when the client has explicitly agreed.",
                    ],
                    [
                      "Working with the brief",
                      "Use the contents to review, edit or copy any generated section. The original request and evidence stay locked. Save individual edits before copying or downloading. Edits to source-derived sections are labelled as your own.",
                    ],
                    [
                      "Privacy and storage",
                      "Analysis runs on your device. The first analysis downloads the local engine assets. The active session is saved in this tab for refresh. “Save brief” stores an archive copy in this browser profile, where you can remove it. No request text is sent for analysis.",
                    ],
                  ].map(([h, p]) => (
                    <div key={h}>
                      <h2>{h}</h2>
                      <p>{p}</p>
                    </div>
                  ))}
                  <button
                    className="btn primary"
                    onClick={() => pageTo("workspace")}
                  >
                    Open workspace
                  </button>
                </section>
              </>
            )}
          </div>
        </main>
      </div>
      {toast && (
        <div className="toast" role="status">
          <Check size={16} />
          {toast}
        </div>
      )}
      {pick && (
        <Modal title="Choose an example" onClose={() => setPick(false)}>
          <p className="sub">Open a sample in the project request editor.</p>
          <div className="pick-list">
            {examples.map((e) => (
              <button key={e.title} onClick={() => loadExample(e)}>
                <span>
                  <strong>{e.title}</strong>
                  <small>{e.type}</small>
                </span>
                <Plus size={16} />
              </button>
            ))}
          </div>
        </Modal>
      )}
      {dialog && (
        <Modal title={dialog.title} onClose={() => setDialog(null)}>
          <p className="sub">{dialog.body}</p>
          <div className="action-row">
            <button className="btn ghost" onClick={() => setDialog(null)}>
              Keep working
            </button>
            <button
              className="btn primary"
              onClick={() => {
                const fn = dialog.action;
                setDialog(null);
                fn?.();
              }}
            >
              {dialog.ok}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
class Boundary extends React.Component<
  { children: React.ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed)
      return (
        <main className="recovery">
          <h1>Workspace recovery</h1>
          <p>
            The current session could not be displayed. Start a fresh session to
            continue.
          </p>
          <button
            className="btn primary"
            onClick={() => {
              try {
                sessionStorage.removeItem(SESSION);
              } catch {}
              location.reload();
            }}
          >
            Reset this tab
          </button>
        </main>
      );
    return this.props.children;
  }
}
createRoot(document.getElementById("root")!).render(
  <Boundary>
    <App />
  </Boundary>,
);
