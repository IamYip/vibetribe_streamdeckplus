import { describe, expect, it, vi } from "vitest";
import {
  DESKTOP_POLL_MS,
  DESKTOP_TITLES_MS,
  type DesktopPorts,
  pollDesktop,
} from "../src/desktop-poll";
import { Hub } from "../src/hub";
import { hook, info, KEY, scan, T } from "./background-fixtures";

const ID = "local_0a1b2c3d-0000-4000-8000-00000000000a";

/** A hub with one session of Claude Desktop whose `name` hook arrived at T. */
function hubWith(name: string, hostSessionId: string | null = ID): Hub {
  const hub = new Hub();
  hub.ingestSnapshot(scan(T - 10_000, [{ ...info, hostSessionId }]));
  hub.ingest(hook(name), T);
  return hub;
}

/** Starts the loop with a fake timer; `next()` runs the next poll. */
async function poll(
  hub: Hub,
  ports: Partial<DesktopPorts>,
  now: number | (() => number) = T + 5_000,
) {
  const lines: string[] = [];
  const timers: { ms: number; fn: () => void }[] = [];
  pollDesktop({
    hub,
    ports: { pins: null, focus: null, titles: null, ...ports },
    now: typeof now === "number" ? () => now : now,
    log: (l) => lines.push(l),
    later: (ms, fn) => timers.push({ ms, fn }),
  });
  await vi.waitFor(() => expect(timers).toHaveLength(1));
  const next = async () => {
    const n = timers.length;
    timers[n - 1]?.fn();
    await vi.waitFor(() => expect(timers).toHaveLength(n + 1));
  };
  return { lines, timers, next };
}

const focusAt = (at: number, asked: (readonly string[])[] = []) => ({
  focus: async (ids: readonly string[]) => {
    asked.push(ids);
    return new Map([[ID, at]]);
  },
});

describe("pollDesktop with the focus of Claude Desktop's sessions", () => {
  it("a Done session opened in Claude Desktop after its turn ended counts as seen", async () => {
    const hub = hubWith("Stop");
    const asked: (readonly string[])[] = [];
    const { lines } = await poll(hub, focusAt(T + 2_000, asked));
    expect(asked).toEqual([[ID]]);
    expect(hub.state(T + 5_000).sessions[0]).toMatchObject({ state: "idle", episodeSeen: true });
    expect(lines).toEqual(["seen in Claude Desktop: 1"]);
  });

  it("an opened request stops escalating but still waits for the answer, as after a jump", async () => {
    const hub = hubWith("PermissionRequest");
    await poll(hub, focusAt(T + 2_000));
    expect(hub.state(T + 5_000).sessions[0]).toMatchObject({
      state: "needs_permission",
      episodeSince: T,
      episodeSeen: true,
    });
  });

  it.each([
    ["before the turn ended: the session was open already", T - 1],
    ["at the very moment the turn ended", T],
    ["later than now: clock skew", T + 60_000],
  ])("a focus %s changes nothing", async (_name, at) => {
    const hub = hubWith("Stop");
    const { lines } = await poll(hub, focusAt(at));
    expect(hub.state(T + 5_000).sessions[0]).toMatchObject({
      state: "done_unseen",
      episodeSeen: false,
    });
    expect(lines).toEqual([]);
  });

  it("reads no focus while no session of Claude Desktop waits to be seen", async () => {
    const seen = hubWith("Stop");
    seen.markSeen({ key: KEY, hostKind: "wsl" }, T + 1_000);
    const asked: (readonly string[])[] = [];
    await poll(seen, focusAt(T + 2_000, asked));
    await poll(hubWith("Stop", null), focusAt(T + 2_000, asked));
    await poll(hubWith("UserPromptSubmit"), focusAt(T + 2_000, asked));
    expect(asked).toEqual([]);
  });

  it("compares with the episode as it is after the read: one that began meanwhile stays unseen", async () => {
    const hub = hubWith("Stop");
    await poll(hub, {
      focus: async () => {
        hub.ingest(hook("PermissionRequest"), T + 3_000);
        return new Map([[ID, T + 2_000]]);
      },
    });
    expect(hub.state(T + 5_000).sessions[0]).toMatchObject({
      state: "needs_permission",
      episodeSince: T + 3_000,
      episodeSeen: false,
    });
  });

  it("reads pins and focus again every 5 s; a failing port is logged and stops neither", async () => {
    const hub = hubWith("Stop");
    let reads = 0;
    const { lines, timers, next } = await poll(hub, {
      pins: async () => {
        reads++;
        if (reads === 1) throw new Error("locked");
        return ["local_b"];
      },
      focus: async () => {
        if (reads === 1) throw new Error("gone");
        return new Map([[ID, T + 2_000]]);
      },
    });
    expect(lines).toEqual([
      "desktop pins failed: Error: locked",
      "desktop focus failed: Error: gone",
    ]);
    expect(timers.map((t) => t.ms)).toEqual([DESKTOP_POLL_MS]);
    await next();
    expect(hub.state(T + 5_000).pins).toEqual(["local_b"]);
    expect(hub.state(T + 5_000).sessions[0]?.state).toBe("idle");
    expect(timers.map((t) => t.ms)).toEqual([DESKTOP_POLL_MS, DESKTOP_POLL_MS]);
  });
});

describe("pollDesktop with the titles of Claude Desktop's sessions", () => {
  /** A hub with Desktop sessions s1 (ID) and s2 (ID2) whose names Claude Code derived. */
  const ID2 = "local_0a1b2c3d-0000-4000-8000-00000000000b";
  function derived(): Hub {
    const hub = new Hub();
    hub.ingestSnapshot(
      scan(T, [
        { ...info, name: "p-x7", nameSource: "derived", hostSessionId: ID },
        { ...info, sessionId: "s2", name: "q-k2", nameSource: "derived", hostSessionId: ID2 },
        { ...info, sessionId: "s3", name: "cli", nameSource: "derived", hostSessionId: null },
      ]),
    );
    return hub;
  }
  const titlesOf = (hub: Hub, at: number) => hub.state(at).sessions.map((s) => s.title);

  it("reads the titles of every Desktop session at once and shows them", async () => {
    const hub = derived();
    const asked: (readonly string[])[] = [];
    let changes = 0;
    hub.onChange(() => changes++);
    await poll(hub, {
      titles: async (ids) => {
        asked.push(ids);
        return new Map([[ID, "Fix the login"]]);
      },
    });
    expect(asked).toEqual([[ID, ID2]]);
    expect(titlesOf(hub, T + 5_000)).toEqual(["Fix the login", "q-k2", "cli"]);
    expect(changes).toBe(1);
  });

  it("reads each file again only after 30 s; a new session is read at once", async () => {
    const hub = derived();
    let clock = T;
    const asked: (readonly string[])[] = [];
    let title = "First";
    const { next } = await poll(
      hub,
      {
        titles: async (ids) => {
          asked.push(ids);
          return new Map(ids.map((id) => [id, title]));
        },
      },
      () => clock,
    );
    clock += DESKTOP_POLL_MS;
    title = "Second";
    hub.ingestSnapshot(
      scan(clock, [
        ...hub.state(clock).sessions.map((s) => ({
          ...info,
          sessionId: s.key.sessionId,
          name: "n",
          nameSource: "derived",
          hostSessionId: s.hostSessionId,
        })),
        { ...info, sessionId: "s4", nameSource: "derived", hostSessionId: "local_new" },
      ]),
    );
    await next();
    expect(asked).toEqual([[ID, ID2], ["local_new"]]);
    clock = T + DESKTOP_TITLES_MS;
    await next();
    expect(asked.at(-1)).toEqual([ID, ID2]);
    expect(titlesOf(hub, clock)).toEqual(["Second", "Second", "n", "Second"]);
  });

  it("reads no titles without a Desktop session, and a failing read is logged and retried", async () => {
    const terminal = new Hub();
    terminal.ingestSnapshot(scan(T, [{ ...info, hostSessionId: null }]));
    const asked: (readonly string[])[] = [];
    await poll(terminal, {
      titles: async (ids) => {
        asked.push(ids);
        return new Map();
      },
    });
    expect(asked).toEqual([]);

    let fail = true;
    const { lines, next } = await poll(derived(), {
      titles: async (ids) => {
        asked.push(ids);
        if (fail) throw new Error("gone");
        return new Map();
      },
    });
    expect(lines).toEqual(["desktop titles failed: Error: gone"]);
    fail = false;
    await next();
    expect(asked).toEqual([
      [ID, ID2],
      [ID, ID2],
    ]);
  });
});
