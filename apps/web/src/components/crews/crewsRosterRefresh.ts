import { CREWS_LABEL, CREWS_URL } from "./crews";
import { parseCrewsMessage, storeCrewsRoster } from "./crewsRoster";

const REFRESH_MS = 5 * 60_000;
const TIMEOUT_MS = 15_000;

/**
 * Loads the dashboard in a hidden frame until it posts its roster. A fetch cannot read the page,
 * which sends no CORS headers. Does nothing when no dashboard answers.
 */
export async function refreshCrewsRoster(url: string, signal: AbortSignal): Promise<void> {
  const done = AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]);
  try {
    // A frame does not report a refused connection, so ask first.
    await fetch(url, { mode: "no-cors", cache: "no-store", signal: done });
  } catch {
    return;
  }
  if (done.aborted) return;
  const { origin } = new URL(url);
  const frame = document.createElement("iframe");
  frame.hidden = true;
  frame.title = CREWS_LABEL;
  // Its own origin, so messages carry it and the frame cannot reach the app.
  frame.setAttribute("sandbox", "allow-scripts allow-same-origin");
  frame.src = url;
  await new Promise<void>((resolve) => {
    const finish = () => {
      window.removeEventListener("message", onMessage);
      done.removeEventListener("abort", finish);
      frame.remove();
      resolve();
    };
    const onMessage = (event: MessageEvent<unknown>) => {
      if (event.source !== frame.contentWindow || event.origin !== origin) return;
      const message = parseCrewsMessage(event.data);
      if (message?.type !== "roster") return;
      storeCrewsRoster(message.projects);
      finish();
    };
    window.addEventListener("message", onMessage);
    done.addEventListener("abort", finish);
    document.body.append(frame);
  });
}

/** Refreshes the roster now and every few minutes. Returns the stop. */
export function startCrewsRosterRefresh(url = CREWS_URL): () => void {
  const stop = new AbortController();
  const refresh = () => void refreshCrewsRoster(url, stop.signal);
  refresh();
  const timer = setInterval(refresh, REFRESH_MS);
  return () => {
    clearInterval(timer);
    stop.abort();
  };
}
