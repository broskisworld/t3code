import { threadKey } from "@t3tools/client-runtime/state/entities";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/shell";
import type { EnvironmentId, ScopedThreadRef } from "@t3tools/contracts";
import * as Schema from "effect/Schema";

import { readLocalStorageValue, writeLocalStorageValue } from "../../hooks/useLocalStorage";

const RETRY_AFTER_MS = 60_000;
const STORAGE_KEY = "t3code.crewsCarriedPins";
const HandoffIds = Schema.Array(Schema.String);
const NO_IDS: ReadonlyArray<string> = [];

type PinShell = Pick<
  EnvironmentThreadShell,
  | "environmentId"
  | "id"
  | "handoff"
  | "archivedAt"
  | "pinnedAt"
  | "pinOrderKey"
  | "settledOverride"
  | "snoozedUntil"
>;

export interface PinMove {
  readonly handoffId: string;
  readonly from: ScopedThreadRef;
  readonly to: ScopedThreadRef;
  readonly toPinned: boolean;
  readonly orderKey: string | null;
}

/**
 * Pins left on the hidden copies of moved threads. The server makes the copy on the other machine
 * unpinned and leaves the pin here. A new copy that is settled or snoozed waits, because pinning
 * would bring it back.
 */
export function pinsToMove(
  threads: ReadonlyArray<PinShell>,
  connected: ReadonlyArray<EnvironmentId>,
  now = Date.now(),
): ReadonlyArray<PinMove> {
  const left = threads.filter(
    (thread) =>
      thread.handoff?.state === "departed" &&
      thread.pinnedAt !== null &&
      thread.archivedAt === null &&
      connected.includes(thread.environmentId) &&
      connected.includes(thread.handoff.environmentId),
  );
  if (left.length === 0) return [];
  const byKey = new Map(
    threads.map((thread) => [
      threadKey({ environmentId: thread.environmentId, threadId: thread.id }),
      thread,
    ]),
  );
  return left.flatMap((thread) => {
    if (thread.handoff?.state !== "departed") return [];
    const { handoffId, environmentId, threadId } = thread.handoff;
    const target = byKey.get(threadKey({ environmentId, threadId }));
    if (
      target === undefined ||
      target.archivedAt !== null ||
      target.settledOverride === "settled" ||
      (target.snoozedUntil !== null && !(Date.parse(target.snoozedUntil) <= now))
    ) {
      return [];
    }
    return [
      {
        handoffId,
        from: { environmentId: thread.environmentId, threadId: thread.id },
        to: { environmentId, threadId },
        toPinned: target.pinnedAt !== null,
        orderKey: thread.pinOrderKey,
      },
    ];
  });
}

const wasCarried = (handoffId: string) =>
  readLocalStorageValue(STORAGE_KEY, NO_IDS, HandoffIds).includes(handoffId);
const markCarried = (handoffId: string) =>
  writeLocalStorageValue(
    STORAGE_KEY,
    (ids) => (ids.includes(handoffId) ? ids : [...ids, handoffId]),
    NO_IDS,
    HandoffIds,
  );

export interface PinCommands {
  readonly pin: (thread: ScopedThreadRef, orderKey: string | null) => Promise<boolean>;
  readonly unpin: (thread: ScopedThreadRef) => Promise<boolean>;
}

/**
 * Moves each pin once: pins the new copy, then unpins the old one. The move is remembered between
 * the two, so a new copy the user unpins stays unpinned even if the old one could not be.
 * `pin` and `unpin` say whether the server took the command.
 */
export function createPinCarrier() {
  // A finished move stays here, so a list that still shows the old pin does not repeat it.
  const started = new Set<string>();
  const carry = async (move: PinMove, send: PinCommands) => {
    if (!wasCarried(move.handoffId)) {
      if (!move.toPinned && !(await send.pin(move.to, move.orderKey))) return false;
      markCarried(move.handoffId);
    }
    return send.unpin(move.from);
  };
  return async (moves: ReadonlyArray<PinMove>, send: PinCommands) => {
    await Promise.all(
      moves.map(async (move) => {
        if (started.has(move.handoffId)) return;
        started.add(move.handoffId);
        if (await carry(move, send).catch(() => false)) return;
        setTimeout(() => started.delete(move.handoffId), RETRY_AFTER_MS);
      }),
    );
  };
}
