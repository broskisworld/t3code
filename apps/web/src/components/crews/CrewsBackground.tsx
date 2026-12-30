import { useAtomValue } from "@effect/atom-react";
import { useEffect } from "react";

import { useConnectedEnvironmentIds } from "../../state/environments";
import { environmentThreadShells, threadEnvironment } from "../../state/threads";
import { useOrchestrationCommand } from "../../state/use-orchestration-command";
import { startCrewsRosterRefresh } from "./crewsRosterRefresh";
import { useCarriedPins } from "./useCarriedPins";

/** What this fork does on every page: keeps the roster fresh and moves pins along with threads. */
export function CrewsBackground() {
  const threads = useAtomValue(environmentThreadShells.threadShellsAtom);
  const connected = useConnectedEnvironmentIds();
  const pin = useOrchestrationCommand(threadEnvironment.pin, { reportFailure: false });
  const unpin = useOrchestrationCommand(threadEnvironment.unpin, { reportFailure: false });
  useCarriedPins(threads, connected, {
    pin: async ({ environmentId, threadId }, orderKey) => {
      const input = orderKey === null ? { threadId } : { threadId, orderKey };
      return (await pin({ environmentId, input }))._tag === "Success";
    },
    unpin: async ({ environmentId, threadId }) =>
      (await unpin({ environmentId, input: { threadId } }))._tag === "Success",
  });

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- timer and hidden frame that load the local dashboard
  useEffect(() => startCrewsRosterRefresh(), []);

  return null;
}
