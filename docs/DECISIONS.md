# Current engineering decisions

- Preserve the source ZIP's visual design system, sidebar, hero, examples, document editor, and archive.
- Replace mandatory four-choice discovery with the proposal's three-state evidence-linked analysis, directly followed by the draft editor.
- Use a single FastAPI backend endpoint for the current UI; Vite proxies it during development, and FastAPI can serve the production build.
- Reuse the existing deterministic extraction and decision vocabulary; the new `proposal_run` assembles the proposal's eight output areas. Keep legacy Python functions/routes for regression compatibility only.
- Keep source text and quotation positions immutable, separate missing prompts from facts, flag conflicts without resolving them automatically, and label user edits.
- Do not persist sessions automatically; opt-in local archive remains available. No third-party AI or integration is used.
