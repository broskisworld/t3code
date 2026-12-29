import { resolveThreadActivityTimestamp } from "@t3tools/client-runtime/state/thread-sort";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useEffectEvent } from "react";

import { readThreadShells } from "../../state/entities";
import { buildThreadRouteParams } from "../../threadRoutes";
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { stackedThreadToast, toastManager } from "../ui/toast";
import { CREWS_URL } from "./crews";
import { crewsThreadTitle, parseCrewsMessage, storeCrewsRoster } from "./crewsRoster";

const CREWS_ORIGIN = new URL(CREWS_URL).origin;

/** The thread with this title in any environment, the most recently active one if several match. */
function findThread(title: string) {
  const activity = (thread: ReturnType<typeof readThreadShells>[number]) =>
    Date.parse(resolveThreadActivityTimestamp(thread) ?? "") || 0;
  return readThreadShells()
    .filter((thread) => thread.title === title)
    .toSorted((a, b) => activity(b) - activity(a))[0];
}

/** Takes the roster and the open requests that the embedded dashboard posts. */
export function useCrewsMessages() {
  const navigate = useNavigate();
  const onMessage = useEffectEvent((event: MessageEvent<unknown>) => {
    if (event.origin !== CREWS_ORIGIN) return;
    const message = parseCrewsMessage(event.data);
    if (message === null) return;
    if (message.type === "roster") return storeCrewsRoster(message.projects);
    const title = crewsThreadTitle(message.project, message.role);
    const thread = findThread(title);
    if (thread) {
      void navigate({
        to: "/$environmentId/$threadId",
        params: buildThreadRouteParams(scopeThreadRef(thread.environmentId, thread.id)),
      });
      return;
    }
    toastManager.add(
      stackedThreadToast({
        type: "error",
        // oxlint-disable-next-line t3code/no-untranslated-copy -- fork-only page, English on purpose (see crews.ts)
        title: `No thread is titled “${title}”`,
      }),
    );
  });
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- window listener for messages from the embedded dashboard
  useEffect(() => {
    const listener = (event: MessageEvent<unknown>) => onMessage(event);
    window.addEventListener("message", listener);
    return () => window.removeEventListener("message", listener);
  }, []);
}
