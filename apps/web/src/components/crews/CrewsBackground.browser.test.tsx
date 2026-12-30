import type { EnvironmentId, ThreadId } from "@t3tools/contracts";
import { describe, expect, it, vi } from "vite-plus/test";

import { act, fakeTimers, render } from "../../../test/render";
import type { pinsToMove } from "./crewsPinCarry";
import { refreshCrewsRoster, startCrewsRosterRefresh } from "./crewsRosterRefresh";
import { storeCrewsRoster, useCrewsRole } from "./crewsRoster";
import { useCarriedPins } from "./useCarriedPins";

const cleanStorage = (): Disposable => {
  localStorage.clear();
  return { [Symbol.dispose]: () => localStorage.clear() };
};
const STORAGE_KEY = "t3code.crewsRoster";
const roster = (...names: ReadonlyArray<string>) =>
  names.map((name) => ({ name, roles: ["steer"] }));
const stored = () => JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");

/** A page that posts `messages` to its parent, as the dashboard does. */
const dashboard = (...messages: ReadonlyArray<unknown>) =>
  URL.createObjectURL(
    new Blob(
      [`<script>for (const m of ${JSON.stringify(messages)}) parent.postMessage(m, "*")</script>`],
      { type: "text/html" },
    ),
  );
const rosterMessage = (projects: unknown) => ({
  source: "crews-dashboard",
  type: "roster",
  projects,
});
const refresh = (url: string) => refreshCrewsRoster(url, new AbortController().signal);

describe("refreshCrewsRoster", () => {
  it("stores the roster the page posts and removes the frame", async () => {
    using _storage = cleanStorage();
    storeCrewsRoster(roster("Acme"));
    await refresh(dashboard({ type: "other" }, rosterMessage(roster("Acme", "Big Co"))));
    expect(stored()).toEqual(roster("Acme", "Big Co"));
    expect(document.querySelector("iframe")).toBeNull();
  });

  it("keeps the last roster when nothing is served or the answer is empty", async () => {
    using _storage = cleanStorage();
    storeCrewsRoster(roster("Acme"));
    await refresh("http://127.0.0.1:9/");
    await refresh(dashboard(rosterMessage([])));
    expect(stored()).toEqual(roster("Acme"));
    expect(document.querySelector("iframe")).toBeNull();
  });

  it("ignores a roster from another window", async () => {
    using _storage = cleanStorage();
    const stop = new AbortController();
    const run = refreshCrewsRoster(dashboard(), stop.signal);
    await vi.waitFor(() => expect(document.querySelector("iframe")).not.toBeNull());
    // Added after the refresh's own listener, so it runs once that one has seen the message.
    const seen = new Promise((resolve) =>
      window.addEventListener("message", resolve, { once: true }),
    );
    window.postMessage(rosterMessage(roster("Fake")), "*");
    await seen;
    expect(stored()).toBeNull();
    stop.abort();
    await run;
    expect(document.querySelector("iframe")).toBeNull();
  });
});

it("refreshes at start and every five minutes, and the sidebar mark follows", async () => {
  using _storage = cleanStorage();
  const fetched = vi.spyOn(window, "fetch").mockRejectedValue(new Error("down"));
  using _timers = fakeTimers({ now: 1_000_000 });
  const stop = startCrewsRosterRefresh();
  expect(fetched).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(5 * 60_000);
  expect(fetched).toHaveBeenCalledTimes(2);
  stop();
  vi.advanceTimersByTime(5 * 60_000);
  expect(fetched).toHaveBeenCalledTimes(2);
  fetched.mockRestore();

  function Mark() {
    return <p>{useCrewsRole("Acme steer")?.steer ? "marked" : "plain"}</p>;
  }
  await using screen = await render(<Mark />, { router: false });
  await expect.element(screen.getByText("plain")).toBeVisible();
  await act(() => storeCrewsRoster(roster("Acme")));
  await expect.element(screen.getByText("marked")).toBeVisible();
});

it("moves a pin when a thread's handoff arrives, wherever it was started", async () => {
  using _storage = cleanStorage();
  const HERE = "here" as EnvironmentId;
  const THERE = "there" as EnvironmentId;
  const connected = [HERE, THERE];
  const sent: Array<unknown> = [];
  const commands = {
    pin: async (thread: unknown) => sent.push(["pin", thread]) > 0,
    unpin: async (thread: unknown) => sent.push(["unpin", thread]) > 0,
  };
  type Threads = Parameters<typeof pinsToMove>[0];
  function Probe(props: { readonly threads: Threads }) {
    useCarriedPins(props.threads, connected, commands);
    return null;
  }
  const base = { archivedAt: null, settledOverride: null, snoozedUntil: null, pinOrderKey: null };
  const old = {
    ...base,
    environmentId: HERE,
    id: "old" as ThreadId,
    pinnedAt: "2026-01-01T00:00:00.000Z",
    handoff: null,
  };
  const next = {
    ...base,
    environmentId: THERE,
    id: "new" as ThreadId,
    pinnedAt: null,
    handoff: null,
  };
  const handoff = {
    state: "departed" as const,
    handoffId: "move-1",
    environmentId: THERE,
    label: "Other machine",
    threadId: next.id,
  };
  await using screen = await render(<Probe threads={[old]} />, { router: false });
  expect(sent).toEqual([]);
  await screen.rerender(<Probe threads={[{ ...old, handoff }, next]} />);
  await vi.waitFor(() =>
    expect(sent).toEqual([
      ["pin", { environmentId: THERE, threadId: "new" }],
      ["unpin", { environmentId: HERE, threadId: "old" }],
    ]),
  );
});
