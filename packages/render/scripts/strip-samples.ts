import type { ExtraView, WindowView } from "@vibetribe/core";
import { extraTile, limitTile } from "../src/fromCore";
import type { LimitsStrip, StatusRow, StripTile } from "../src/model";

/**
 * Touch strip samples as the deck builds them (limits and extra from core views), one per state
 * plus the widest realistic texts. Snapshots, measurement and gallery share this list.
 */

const NOW = Date.UTC(2026, 9, 10, 12, 0);
const TZ = "Europe/Berlin";

const fiveHour = (over: Partial<WindowView> = {}): WindowView => ({
  id: "five_hour",
  usedPct: 42,
  resetsAt: NOW + 8_100_000,
  pacePct: 35,
  aheadOfPlan: false,
  level: "neutral",
  stale: false,
  receivedAt: NOW,
  rolledOver: false,
  ...over,
});

const week = (over: Partial<WindowView> = {}): WindowView => ({
  ...fiveHour(),
  id: "seven_day",
  usedPct: 18,
  resetsAt: NOW + 3 * 86_400_000 + 4 * 3_600_000,
  pacePct: 20,
  ...over,
});

const limits = (
  five: WindowView | null,
  seven: WindowView | null,
  o: { auth?: "ok" | "expired"; noWindow?: boolean; loginLeftMs?: number } = {},
): LimitsStrip => ({
  kind: "limits",
  fiveHour: limitTile(
    "5h",
    five,
    o.auth ?? "ok",
    NOW,
    TZ,
    o.noWindow ?? false,
    o.loginLeftMs ?? null,
  ),
  week: limitTile("Week", seven, o.auth ?? "ok", NOW, TZ, false, o.loginLeftMs ?? null),
});

const extraView = (over: Partial<ExtraView> = {}): ExtraView => ({
  enabled: true,
  usedCredits: 12.4,
  monthlyLimit: 50,
  currency: "EUR",
  stale: false,
  receivedAt: NOW - 3_600_000,
  ...over,
});

const WINDOWS_OK: StatusRow[] = [
  { source: "WIN", health: "ok" },
  { source: "WSL", health: "ok" },
  { source: "REM", health: "ok" },
  { source: "LIM", health: "ok" },
];

const FIVE_MIXED: StatusRow[] = [
  { source: "WIN", health: "ok" },
  { source: "WSL", health: "missing" },
  { source: "REM", health: "off" },
  { source: "LIM", health: "stale" },
  { source: "CI", health: "ok" },
];

const MAC_ROWS: StatusRow[] = [
  { source: "MAC", health: "ok" },
  { source: "REM", health: "ok" },
  { source: "LIM", health: "stale" },
];

export const STRIP_SAMPLES: [string, StripTile][] = [
  ["limits", limits(fiveHour(), week())],
  [
    "limits-amber-ahead",
    limits(
      fiveHour({ usedPct: 82, pacePct: 60, aheadOfPlan: true, level: "amber" }),
      week({ usedPct: 64, pacePct: 50, aheadOfPlan: true, level: "amber" }),
    ),
  ],
  // the widest numbers and reset times: 100 %, ahead, "4h 59m" and "6d 23h"
  [
    "limits-red-full",
    limits(
      fiveHour({
        usedPct: 100,
        pacePct: 90,
        aheadOfPlan: true,
        level: "red",
        resetsAt: NOW + 17_940_000,
      }),
      week({
        usedPct: 100,
        pacePct: 95,
        aheadOfPlan: true,
        level: "red",
        resetsAt: NOW + 6 * 86_400_000 + 23 * 3_600_000,
      }),
    ),
  ],
  [
    "limits-as-of",
    limits(
      fiveHour({ stale: true, receivedAt: NOW - 1_800_000 }),
      week({ usedPct: 100, level: "red", stale: true, receivedAt: NOW - 1_800_000 }),
    ),
  ],
  ["limits-sign-in", limits(fiveHour(), week(), { auth: "expired" })],
  ["limits-sign-in-no-data", limits(null, null, { auth: "expired" })],
  // the widest login note: "Login 59m"
  ["limits-login", limits(fiveHour(), week(), { loginLeftMs: 59 * 60_000 })],
  ["limits-no-window", limits(null, week(), { noWindow: true })],
  ["limits-no-data", limits(null, null)],
  ["limits-new-window", limits(fiveHour({ usedPct: 0, pacePct: 0, rolledOver: true }), week())],
  ["extra", extraTile(extraView(), "ok", TZ)],
  ["extra-amber", extraTile(extraView({ usedCredits: 41.5 }), "ok", TZ)],
  ["extra-red", extraTile(extraView({ usedCredits: 50 }), "ok", TZ)],
  ["extra-large", extraTile(extraView({ usedCredits: 1234.56, monthlyLimit: 5000 }), "ok", TZ)],
  [
    "extra-huge",
    extraTile(extraView({ usedCredits: 123_456.78, monthlyLimit: 200_000 }), "ok", TZ),
  ],
  ["extra-dollar", extraTile(extraView({ currency: "USD" }), "ok", TZ)],
  ["extra-no-limit", extraTile(extraView({ monthlyLimit: null }), "ok", TZ)],
  ["extra-as-of", extraTile(extraView({ stale: true }), "ok", TZ)],
  ["extra-as-of-no-limit", extraTile(extraView({ stale: true, monthlyLimit: null }), "ok", TZ)],
  ["extra-disabled", extraTile(extraView({ enabled: false }), "ok", TZ)],
  ["extra-no-credit", extraTile(extraView({ enabled: false, inactive: "no_credit" }), "ok", TZ)],
  [
    "extra-limit-hit",
    extraTile(extraView({ enabled: false, inactive: "limit_reached" }), "ok", TZ),
  ],
  ["extra-sign-in", extraTile(extraView(), "expired", TZ)],
  ["extra-sign-in-no-data", extraTile(null, "expired", TZ)],
  ["extra-no-data", extraTile(null, "ok", TZ)],
  ["status-ok", { kind: "status", rows: WINDOWS_OK, alert: null }],
  [
    "status-ok-ci",
    { kind: "status", rows: [...WINDOWS_OK, { source: "CI", health: "ok" }], alert: null },
  ],
  ["status-bad", { kind: "status", rows: FIVE_MIXED, alert: null }],
  // the widest rows: every source down
  [
    "status-all-down",
    {
      kind: "status",
      rows: FIVE_MIXED.map((r) => ({ ...r, health: "missing" as const })),
      alert: null,
    },
  ],
  ["status-port-in-use", { kind: "status", rows: WINDOWS_OK, alert: "Port in use" }],
  ["status-setup", { kind: "status", rows: WINDOWS_OK, alert: "Setup" }],
  ["status-bad-alert", { kind: "status", rows: FIVE_MIXED, alert: "Port in use" }],
  ["status-no-token-bad", { kind: "status", rows: FIVE_MIXED, alert: "No token" }],
  ["status-expanded", { kind: "status", rows: FIVE_MIXED, alert: null, expanded: true }],
  ["status-expanded-ok", { kind: "status", rows: WINDOWS_OK, alert: null, expanded: true }],
  [
    "status-expanded-alert",
    { kind: "status", rows: FIVE_MIXED, alert: "Port in use", expanded: true },
  ],
  ["status-mac", { kind: "status", rows: MAC_ROWS, alert: null }],
  ["status-mac-expanded", { kind: "status", rows: MAC_ROWS, alert: null, expanded: true }],
  [
    "status-mac-all-off",
    {
      kind: "status",
      rows: MAC_ROWS.map((r) => ({ ...r, health: "off" as const })),
      alert: "Sign in",
    },
  ],
];
