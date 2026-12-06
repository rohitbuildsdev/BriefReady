let ready;
async function loadEngine() {
  const base = new URL("./runtime/", self.location.href).href;
  importScripts(base + "pyodide.js");
  const py = await loadPyodide({ indexURL: base });
  const response = await fetch(base + "core.py");
  if (!response.ok) throw new Error("Engine asset unavailable.");
  py.runPython(await response.text());
  py.runPython(
    'import json\ndef process_message(payload):\n    p=json.loads(payload)\n    return json.dumps(run(p["text"], p["answers"], p["generate"]), ensure_ascii=False)',
  );
  return py.globals.get("process_message");
}
self.onmessage = async ({ data }) => {
  try {
    if (!ready)
      ready = loadEngine().catch((error) => {
        ready = null;
        throw error;
      });
    self.postMessage({ id: data.id, status: "loading" });
    const process = await ready;
    self.postMessage({ id: data.id, status: "processing" });
    const result = JSON.parse(process(JSON.stringify(data)));
    self.postMessage({ id: data.id, result });
  } catch {
    self.postMessage({
      id: data.id,
      error:
        "The local engine could not complete this request. Your text is still here. Please retry.",
    });
  }
};
