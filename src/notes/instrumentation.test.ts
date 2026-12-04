import { scrub } from "../errors";
import { EVENTS_KEY, MAX_LOG, record, type LoggedEvent } from "./instrumentation";
import { createNoteStore, type StoreLike } from "./store";
import * as events from "../events";
import type { ErrorEvent } from "@sentry/react";

vi.mock("@sentry/react", () => ({
  init: vi.fn(),
  captureException: vi.fn(),
  openFeatureIntegration: () => ({ name: "OpenFeature" }),
  OpenFeatureIntegrationHook: class {
    after(): void {}
  },
}));

function must<T>(v: T | null | undefined): T {
  if (v === null || v === undefined) throw new Error("expected a value");
  return v;
}

function fake() {
  const data = new Map<string, string>();
  const s: StoreLike & { data: Map<string, string> } = {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
  return s;
}

afterEach(() => vi.restoreAllMocks());

test("event_log_never_contains_note_text", () => {
  const s = fake();
  const secret = "my secret diary entry";
  createNoteStore(s).add(secret);
  record("note_saved", { note_count: 1, note_length: secret.length, iso_year: 2026, iso_week: 49 }, s);
  record("note_rejected", { reason: "empty" }, s);
  const raw = must(s.data.get(EVENTS_KEY));
  expect(raw).not.toContain("secret");
  const log = JSON.parse(raw) as LoggedEvent[];
  expect(log.map((e) => e.name)).toEqual(["note_saved", "note_rejected"]);
  expect(must(log[0]).props.note_length).toBe(secret.length);
});

test("record_writes_only_the_local_log_and_never_calls_track", () => {
  const spy = vi.spyOn(events, "track").mockImplementation(() => undefined);
  const s = fake();
  for (const n of [
    "session_started",
    "note_saved",
    "note_rejected",
    "notes_cleared",
    "notes_load_failed",
  ] as const) {
    record(n, {}, s);
  }
  expect(spy).not.toHaveBeenCalled();
  const log = JSON.parse(must(s.data.get(EVENTS_KEY))) as LoggedEvent[];
  expect(log.map((e) => e.name)).toEqual([
    "session_started",
    "note_saved",
    "note_rejected",
    "notes_cleared",
    "notes_load_failed",
  ]);
});

test("sentry_scrub_drops_note_text", () => {
  const event = {
    message: "saved: my secret diary entry",
    logentry: { message: "my secret diary entry" },
    exception: { values: [{ type: "Error", value: "my secret diary entry" }] },
    breadcrumbs: [{ category: "ui.input", message: "my secret diary entry" }],
  } as unknown as ErrorEvent;
  expect(JSON.stringify(scrub(event))).not.toContain("secret");
});

test("event_log_caps_at_2000_and_swallows_storage_errors", () => {
  const s = fake();
  for (let i = 0; i < MAX_LOG + 5; i++) record("note_saved", { note_count: i }, s);
  const log = JSON.parse(must(s.data.get(EVENTS_KEY))) as LoggedEvent[];
  expect(log).toHaveLength(MAX_LOG);
  expect(must(log[0]).props.note_count).toBe(5);
  expect(must(log.at(-1)).props.note_count).toBe(MAX_LOG + 4);

  s.data.set(EVENTS_KEY, "{broken");
  record("notes_cleared", {}, s);
  expect(JSON.parse(must(s.data.get(EVENTS_KEY)))).toHaveLength(1);

  s.setItem = () => {
    throw new Error("quota");
  };
  expect(() => {
    record("notes_cleared", {}, s);
  }).not.toThrow();
  s.getItem = () => {
    throw new Error("blocked");
  };
  expect(() => {
    record("notes_cleared", {}, s);
  }).not.toThrow();
  vi.spyOn(events, "track").mockImplementation(() => {
    throw new Error("bad name");
  });
  expect(() => {
    record("notes_cleared", {}, s);
  }).not.toThrow();
});
