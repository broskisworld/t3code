import { useEffect, useEffectEvent, useState } from "react";

import { createPinCarrier, type PinCommands, type PinMove, pinsToMove } from "./crewsPinCarry";

/** Moves the pin of every thread that continued on another machine, once per move. */
export function useCarriedPins(
  threads: Parameters<typeof pinsToMove>[0],
  connected: Parameters<typeof pinsToMove>[1],
  commands: PinCommands,
) {
  const [carry] = useState(createPinCarrier);
  const run = useEffectEvent((moves: ReadonlyArray<PinMove>) => carry(moves, commands));
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- answers a move the servers report, wherever it was started
  useEffect(() => void run(pinsToMove(threads, connected)), [threads, connected]);
}
