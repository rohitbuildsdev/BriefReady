# Engineering decisions

- Share one pure-Python analysis engine between a same-origin, on-demand Web Worker running Pyodide and an optional FastAPI service. The hosted edition processes request text on the device. The first analysis downloads the bundled runtime from the app host.
- Use React, TypeScript, Vite and Tailwind with custom CSS. The dashboard is a working discovery desk, with the current request, workflow and selectable sample inputs.
- Store only the active session in sessionStorage for tab refresh. Saving a finished brief to the device archive is explicit. Local data is available to anyone using this browser profile.
- Keep original strings and code-point spans immutable. User answers, explicit approval, manual section revisions and unapproved suggestions carry separate labels.
- Prioritise disputes over scope, then decisions affecting features, timing, design, ownership and completion. Compound decisions can introduce one dependent level. Deferred choices remain open.
- Publish the hosted app with public link access for hackathon judges. Package the identical static build for local use or independent free hosting. No accounts, telemetry, remote inference, database or third-party runtime assets are required by the app.
