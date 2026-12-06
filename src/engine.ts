import { validModel, type Answer, type Model } from "./model";
let active: AbortController | null = null;
export function stopEngine() { active?.abort(); }
export async function processRequest(text: string, _answers: Record<string, Answer>, _generate: boolean, onStatus: (status: string) => void): Promise<Model> {
  const controller = new AbortController(); active = controller;
  const cancel = () => controller.abort();
  const timeout = window.setTimeout(cancel, 30000);
  window.addEventListener("briefready:cancel", cancel);
  try {
    onStatus("Analysing your request…");
    const response = await fetch("/api/proposal", {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({text}), signal:controller.signal});
    if (!response.ok) throw new Error("Analysis could not finish. Check that the BriefReady backend is running and retry.");
    const result: unknown = await response.json();
    if (!validModel(result) || result.original !== text) throw new Error("The engine returned an invalid or incomplete result.");
    return result;
  } catch (error) {
    if (controller.signal.aborted) throw new Error("Analysis cancelled or timed out. Your work is still here.");
    throw error;
  } finally { clearTimeout(timeout); window.removeEventListener("briefready:cancel",cancel); if (active === controller) active = null; }
}
