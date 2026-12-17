import { describe, expect, it } from "vitest";
import { SessionStore } from "../src/store";
import type { SessionFileInfo } from "../src/types";
import { ev, file } from "./helpers";

const DESKTOP_ID = "local_abc";

/** One Desktop session in WSL whose session file carries these fields. */
function storeWith(over: Partial<SessionFileInfo>): SessionStore {
  const store = new SessionStore();
  store.applySnapshot({
    host: "wsl:Ubuntu",
    hostKind: "wsl",
    at: 1,
    sessions: [file({ entrypoint: "claude-desktop", hostSessionId: DESKTOP_ID, ...over })],
  });
  return store;
}

const titleOf = (store: SessionStore): string | undefined => store.view(1)[0]?.title;
const desktop = (title: string) => new Map([[DESKTOP_ID, title]]);

describe("session title", () => {
  it("Claude Desktop's title wins over a name Claude Code derived from the folder", () => {
    const store = storeWith({ name: "atlas-x7", nameSource: "derived" });
    expect(titleOf(store)).toBe("atlas-x7");
    store.applyDesktopTitles(desktop("Fix the login flow"));
    expect(titleOf(store)).toBe("Fix the login flow");
  });

  it.each([
    ["absent", null],
    ["anything but derived", "user"],
  ])("a name whose source is %s wins over Claude Desktop's title", (_name, nameSource) => {
    const store = storeWith({ name: "My own name", nameSource });
    store.applyDesktopTitles(desktop("Fix the login flow"));
    expect(titleOf(store)).toBe("My own name");
  });

  it("a title from events wins over a derived name, Claude Desktop's title over both", () => {
    const store = storeWith({ name: "atlas-x7", nameSource: "derived" });
    store.apply(ev({ type: "renamed", at: 1, title: "Renamed by hook" }));
    expect(titleOf(store)).toBe("Renamed by hook");
    store.applyDesktopTitles(desktop("Fix the login flow"));
    expect(titleOf(store)).toBe("Fix the login flow");
  });

  it("without any name the folder names the session, as before", () => {
    expect(titleOf(storeWith({ name: null, nameSource: null }))).toBe("atlas");
    expect(titleOf(storeWith({ name: "  ", nameSource: "derived" }))).toBe("atlas");
  });

  it("follows Claude Desktop when it retitles; ids it does not list keep their last title", () => {
    const store = storeWith({ name: "atlas-x7", nameSource: "derived" });
    expect(store.applyDesktopTitles(desktop("First"))).toBe(true);
    expect(store.applyDesktopTitles(desktop("First"))).toBe(false);
    expect(store.applyDesktopTitles(desktop("Second"))).toBe(true);
    expect(titleOf(store)).toBe("Second");
    expect(store.applyDesktopTitles(new Map())).toBe(false);
    expect(titleOf(store)).toBe("Second");
  });

  it("a blank Desktop title does not hide the next name in line", () => {
    const store = storeWith({ name: "atlas-x7", nameSource: "derived" });
    store.applyDesktopTitles(desktop("   "));
    expect(titleOf(store)).toBe("atlas-x7");
  });

  it("ignores titles for sessions without that Desktop id", () => {
    const store = storeWith({ name: "atlas-x7", nameSource: "derived", hostSessionId: null });
    expect(store.applyDesktopTitles(desktop("Fix the login flow"))).toBe(false);
    expect(titleOf(store)).toBe("atlas-x7");
  });

  it("a session whose Desktop id changes drops the title of the old one", () => {
    const store = storeWith({ name: "atlas-x7", nameSource: "derived" });
    store.applyDesktopTitles(desktop("Old"));
    store.applyFileDelta(
      "wsl:Ubuntu",
      "wsl",
      2,
      file({ hostSessionId: "local_def", name: "atlas-x7", nameSource: "derived" }),
    );
    expect(titleOf(store)).toBe("atlas-x7");
  });
});
