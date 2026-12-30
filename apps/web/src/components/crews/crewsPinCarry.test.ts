import type { EnvironmentId, ThreadId } from "@t3tools/contracts";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { removeLocalStorageItem } from "../../hooks/useLocalStorage";
import { createPinCarrier, pinsToMove } from "./crewsPinCarry";

const HERE = "here" as EnvironmentId;
const THERE = "there" as EnvironmentId;
const PINNED_AT = "2026-01-01T00:00:00.000Z";
const NOW = Date.parse("2026-01-02T00:00:00.000Z");

type Shell = Parameters<typeof pinsToMove>[0][number];
const shell = (over: Partial<Shell>): Shell => ({
  environmentId: THERE,
  id: "new" as ThreadId,
  handoff: null,
  archivedAt: null,
  pinnedAt: null,
  pinOrderKey: null,
  settledOverride: null,
  snoozedUntil: null,
  ...over,
});
const departed = (over: Partial<Shell> = {}) =>
  shell({
    environmentId: HERE,
    id: "old" as ThreadId,
    pinnedAt: PINNED_AT,
    pinOrderKey: "n",
    handoff: {
      state: "departed",
      handoffId: "move-1",
      environmentId: THERE,
      label: "Other machine",
      threadId: "new" as ThreadId,
    },
    ...over,
  });
const find = (threads: ReadonlyArray<Shell>, connected = [HERE, THERE]) =>
  pinsToMove(threads, connected, NOW);

const commands = () => ({
  pin: vi.fn(async (..._: ReadonlyArray<unknown>) => true),
  unpin: vi.fn(async (..._: ReadonlyArray<unknown>) => true),
});
const FROM = { environmentId: HERE, threadId: "old" };
const TO = { environmentId: THERE, threadId: "new" };

beforeEach(() => removeLocalStorageItem("t3code.crewsCarriedPins"));

describe("pinsToMove", () => {
  it("finds the pin a moved thread left behind", () => {
    expect(find([departed(), shell({})])).toEqual([
      { handoffId: "move-1", from: FROM, to: TO, toPinned: false, orderKey: "n" },
    ]);
  });

  it.each([
    ["the old copy was not pinned", [departed({ pinnedAt: null }), shell({})]],
    ["the thread did not move", [departed({ handoff: null }), shell({})]],
    ["the new copy is not listed yet", [departed()]],
    ["the new copy is archived", [departed(), shell({ archivedAt: PINNED_AT })]],
    ["the new copy is settled", [departed(), shell({ settledOverride: "settled" })]],
    ["the new copy is snoozed", [departed(), shell({ snoozedUntil: "2026-01-03T00:00:00.000Z" })]],
  ])("leaves it when %s", (_, threads) => {
    expect(find(threads)).toEqual([]);
  });

  it("waits until both machines are connected", () => {
    expect(find([departed(), shell({})], [HERE])).toEqual([]);
    expect(find([departed(), shell({})], [THERE])).toEqual([]);
  });
});

describe("createPinCarrier", () => {
  it("pins the new copy in the same place, then unpins the old one, once", async () => {
    const send = commands();
    const carry = createPinCarrier();
    const moves = find([departed(), shell({})]);
    await Promise.all([carry(moves, send), carry(moves, send)]);
    await carry(moves, send);
    expect(send.pin.mock.calls).toEqual([[TO, "n"]]);
    expect(send.unpin.mock.calls).toEqual([[FROM]]);
  });

  it("only unpins the old copy when the new one is pinned already", async () => {
    const send = commands();
    await createPinCarrier()(find([departed(), shell({ pinnedAt: PINNED_AT })]), send);
    expect(send.pin).not.toHaveBeenCalled();
    expect(send.unpin).toHaveBeenCalledOnce();
  });

  it("does not pin again after a restart when the user unpinned the new copy", async () => {
    const send = commands();
    send.unpin.mockResolvedValueOnce(false);
    const moves = find([departed(), shell({})]);
    await createPinCarrier()(moves, send);
    await createPinCarrier()(moves, send);
    expect(send.pin).toHaveBeenCalledOnce();
    expect(send.unpin).toHaveBeenCalledTimes(2);
  });

  it("keeps the old pin when the new copy could not be pinned, and tries again later", async () => {
    vi.useFakeTimers();
    try {
      const send = commands();
      send.pin.mockResolvedValueOnce(false);
      const carry = createPinCarrier();
      const moves = find([departed(), shell({})]);
      await carry(moves, send);
      await carry(moves, send);
      expect(send.pin).toHaveBeenCalledOnce();
      expect(send.unpin).not.toHaveBeenCalled();
      vi.advanceTimersByTime(60_000);
      await carry(moves, send);
      expect(send.pin).toHaveBeenCalledTimes(2);
      expect(send.unpin).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });
});
