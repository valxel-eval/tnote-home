import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { Notes } from "./Notes";
import { NOTES_KEY, type StoreLike } from "./store";

import { track } from "../events";
import { EVENTS_KEY, type LoggedEvent } from "./instrumentation";

// ADR-TNOTE-FEAT-7-2: product events go only to the local log, never through track().
vi.mock("../events", () => ({ track: vi.fn() }));

class Fake implements StoreLike {
  data = new Map<string, string>();
  failSet = false;
  failRemove = false;
  failGet = false;
  // The failing modes hit the notes key only, so the best-effort event log can still be read back.
  getItem(k: string) {
    if (this.failGet && k === NOTES_KEY) throw new Error("blocked");
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    if (this.failSet && k === NOTES_KEY) throw new Error("quota");
    this.data.set(k, v);
  }
  removeItem(k: string) {
    if (this.failRemove) throw new Error("denied");
    this.data.delete(k);
  }
}

function seed(f: Fake, texts: string[]) {
  f.data.set(
    NOTES_KEY,
    JSON.stringify({
      v: 1,
      notes: texts.map((t, i) => ({ id: `id${String(i)}`, text: t, createdAt: "2026-01-01T00:00:00Z" })),
    }),
  );
}

const logOf = (f: Fake): LoggedEvent[] => JSON.parse(f.data.get(EVENTS_KEY) ?? "[]") as LoggedEvent[];
const namesOf = (f: Fake) => logOf(f).map((e) => e.name);

let clock = 10_000;
const now = () => clock;
const setup = (f: Fake) => ({ user: userEvent.setup(), ...render(<Notes storage={f} now={now} />) });
const items = () => screen.queryAllByRole("listitem").map((li) => li.textContent);
const box = () => screen.getByRole("textbox", { name: "Note" });

beforeEach(() => {
  vi.mocked(track).mockClear();
  clock = 10_000;
});

describe("Notes", () => {
  it("renders_textbox_save_and_delete_all_with_accessible_names", () => {
    setup(new Fake());
    expect(box()).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete all notes" })).toBeInTheDocument();
  });

  it("empty_state_shown_with_no_list_items", () => {
    setup(new Fake());
    expect(screen.getByRole("status")).toHaveTextContent(/notes will appear here/i);
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
  });

  it("save_lists_note_as_text_and_empties_box", async () => {
    const f = new Fake();
    const { user } = setup(f);
    await user.type(box(), "buy milk");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(items()).toEqual(["buy milk"]);
    expect(box()).toHaveValue("");
    expect(f.data.get(NOTES_KEY)).toContain("buy milk");
    expect(namesOf(f)).toEqual(["session_started", "note_saved"]);
  });

  it("second_save_within_500ms_adds_one_note", async () => {
    const { user } = setup(new Fake());
    await user.type(box(), "one");
    await user.click(screen.getByRole("button", { name: "Save" }));
    clock += 100;
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(items()).toEqual(["one"]);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("save_after_guard_window_adds_second_note", async () => {
    const { user } = setup(new Fake());
    await user.type(box(), "one");
    await user.click(screen.getByRole("button", { name: "Save" }));
    clock += 600;
    await user.type(box(), "two");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(items()).toEqual(["two", "one"]);
  });

  it("empty_save_shows_type_a_note_first_and_adds_nothing", async () => {
    const f = new Fake();
    const { user } = setup(f);
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Type a note first");
    expect(f.data.has(NOTES_KEY)).toBe(false);
    expect(logOf(f).find((e) => e.name === "note_rejected")?.props).toEqual({ reason: "empty" });
  });

  it("whitespace_only_save_shows_same_message", async () => {
    const f = new Fake();
    const { user } = setup(f);
    await user.type(box(), "  \t{Enter} ");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Type a note first");
    expect(f.data.has(NOTES_KEY)).toBe(false);
    expect(items()).toEqual([]);
  });

  it("markup_in_note_rendered_literally", async () => {
    const { user, container } = setup(new Fake());
    await user.type(box(), "<b>hi</b>");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(items()).toEqual(["<b>hi</b>"]);
    expect(container.querySelector("li b")).toBeNull();
  });

  it("delete_all_empties_list_and_shows_empty_state", async () => {
    const f = new Fake();
    seed(f, ["a", "b"]);
    const { user } = setup(f);
    expect(items()).toEqual(["a", "b"]);
    await user.click(screen.getByRole("button", { name: "Delete all notes" }));
    expect(items()).toEqual([]);
    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(f.data.has(NOTES_KEY)).toBe(false);
    expect(logOf(f).find((e) => e.name === "notes_cleared")?.props).toEqual({ cleared_count: 2 });
  });

  it("delete_all_with_no_notes_changes_nothing_and_shows_no_error", async () => {
    const f = new Fake();
    const { user } = setup(f);
    await user.click(screen.getByRole("button", { name: "Delete all notes" }));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(namesOf(f)).not.toContain("notes_cleared");
  });

  it("refused_save_keeps_text_and_shows_could_not_save_message", async () => {
    const f = new Fake();
    f.failSet = true;
    const { user } = setup(f);
    await user.type(box(), "keep me");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(box()).toHaveValue("keep me");
    expect(items()).toEqual([]);
    expect(screen.getByRole("alert")).toHaveTextContent("could not be saved in this browser");
    expect(logOf(f).find((e) => e.name === "note_rejected")?.props).toEqual({ reason: "storage_refused" });
  });

  it("failed_delete_keeps_list_and_shows_could_not_be_deleted", async () => {
    const f = new Fake();
    seed(f, ["a"]);
    f.failRemove = true;
    const { user } = setup(f);
    await user.click(screen.getByRole("button", { name: "Delete all notes" }));
    expect(items()).toEqual(["a"]);
    expect(screen.getByRole("alert")).toHaveTextContent("could not be deleted");
  });

  it("unavailable_storage_shows_empty_state_and_cannot_store_message", () => {
    const f = new Fake();
    f.failGet = true;
    setup(f);
    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("cannot be stored");
    expect(logOf(f).find((e) => e.name === "notes_load_failed")?.props).toEqual({
      reason: "storage_unavailable",
    });
  });

  it("corrupt_value_shows_message_and_next_save_is_listed", async () => {
    const f = new Fake();
    f.data.set(NOTES_KEY, "{not json");
    const { user } = setup(f);
    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("could not be read");
    expect(logOf(f).find((e) => e.name === "notes_load_failed")?.props).toEqual({
      reason: "unreadable_data",
    });
    await user.type(box(), "fresh");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(items()).toEqual(["fresh"]);
    expect(f.data.get("tnote.notes.v1.unreadable")).toBe("{not json");
  });

  it("records_events_with_lengths_only", async () => {
    const f = new Fake();
    const { user } = setup(f);
    await user.type(box(), "secret text");
    await user.click(screen.getByRole("button", { name: "Save" }));
    const log = logOf(f);
    expect(log.map((e) => e.name)).toEqual(["session_started", "note_saved"]);
    expect(log[0]?.props).toEqual({ stored_note_count: 0 });
    const saved = log[1]?.props;
    expect(saved?.note_length).toBe("secret text".length);
    expect(saved?.note_count).toBe(1);
    expect(typeof saved?.iso_year).toBe("number");
    expect(typeof saved?.iso_week).toBe("number");
    expect(f.data.get(EVENTS_KEY)).not.toContain("secret");
  });

  it("whitespace_only_save_is_rejected_with_reason_whitespace_only", async () => {
    const f = new Fake();
    const { user } = setup(f);
    await user.type(box(), "   ");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(logOf(f).find((e) => e.name === "note_rejected")?.props).toEqual({
      reason: "whitespace_only",
    });
  });

  it("session_started_records_stored_note_count", () => {
    const f = new Fake();
    seed(f, ["a", "b", "c"]);
    setup(f);
    expect(logOf(f)[0]).toMatchObject({ name: "session_started", props: { stored_note_count: 3 } });
  });

  it("product_events_never_go_through_track", async () => {
    const f = new Fake();
    seed(f, ["a"]);
    const { user } = setup(f);
    await user.type(box(), "x");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await user.click(screen.getByRole("button", { name: "Delete all notes" }));
    expect(namesOf(f)).toEqual(["session_started", "note_saved", "notes_cleared"]);
    expect(track).not.toHaveBeenCalled();
  });

  it("axe_scan_reports_no_serious_violations", async () => {
    const f = new Fake();
    seed(f, ["a"]);
    const { container, user } = setup(f);
    await user.click(screen.getByRole("button", { name: "Save" }));
    const r = await axe.run(container, {
      runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"],
      rules: { "color-contrast": { enabled: false } },
    });
    expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
  });

  it("messages_use_alert_and_status_roles", async () => {
    const { user } = setup(new Fake());
    const status = screen.getByRole("status");
    expect(box()).toHaveAttribute("aria-describedby", status.id);
    await user.click(screen.getByRole("button", { name: "Save" }));
    const alert = screen.getByRole("alert");
    expect(box().getAttribute("aria-describedby")).toContain(alert.id);
    expect(within(alert).getByText("Type a note first")).toBeInTheDocument();
  });

  it("reloads_when_another_tab_changes_notes", () => {
    const f = new Fake();
    setup(f);
    seed(f, ["from other tab"]);
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: NOTES_KEY }));
    });
    expect(items()).toEqual(["from other tab"]);
  });
});
