import { validModel, compactAnswers, type Answer, type Model } from "./model";
let worker: Worker | null = null;
export function stopEngine() {
  worker?.terminate();
  worker = null;
}
export function processRequest(
  text: string,
  answers: Record<string, Answer>,
  generate: boolean,
  onStatus: (status: string) => void,
): Promise<Model> {
  const id = crypto.randomUUID();
  const data = { id, text, answers: compactAnswers(answers), generate };
  return new Promise((resolve, reject) => {
    if (!worker)
      worker = new Worker(new URL("discovery-worker.js", document.baseURI));
    const instance = worker;
    const timer = window.setTimeout(
      () =>
        fail(
          "The engine took too long to load. Retry when the site connection is available.",
        ),
      75000,
    );
    const cleanup = () => {
      clearTimeout(timer);
      instance.removeEventListener("message", message);
      instance.removeEventListener("error", crash);
      window.removeEventListener("briefready:cancel", cancel);
    };
    const fail = (s: string) => {
      cleanup();
      stopEngine();
      reject(new Error(s));
    };
    const cancel = () => fail("Cancelled. Your work is still here.");
    const crash = () =>
      fail("The local engine could not start. Reload or retry your request.");
    const message = (e: MessageEvent) => {
      if (e.data?.id !== id) return;
      if (e.data.status) {
        onStatus(
          e.data.status === "loading"
            ? "Opening the local engine…"
            : generate
              ? "Preparing your brief…"
              : "Analysing your request…",
        );
        return;
      }
      if (e.data.error) {
        fail(e.data.error);
        return;
      }
      if (!validModel(e.data.result) || e.data.result.original !== text) {
        fail("The engine returned an incomplete result. Please retry.");
        return;
      }
      cleanup();
      resolve(e.data.result);
    };
    instance.addEventListener("message", message);
    instance.addEventListener("error", crash);
    window.addEventListener("briefready:cancel", cancel);
    instance.postMessage(data);
  });
}
