import { NOTES_KEY, UNREADABLE_KEY, createNoteStore, type StoreLike } from "./store";

function must<T>(v: T | null | undefined): T {
  if (v === null || v === undefined) throw new Error("expected a value");
  return v;
}

function fake(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  const s: StoreLike & { data: Map<string, string> } = {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
  return s;
}
const boom = () => {
  throw new Error("blocked");
};

test("add_prepends_newest_first", () => {
  const store = createNoteStore(fake());
  store.add("hello");
  const r = store.add("world");
  expect("notes" in r && r.notes.map((n) => n.text)).toEqual(["world", "hello"]);
});

test("identical_notes_kept_with_distinct_ids", () => {
  const store = createNoteStore(fake());
  store.add("same");
  const r = store.add("same");
  if (!("notes" in r)) throw new Error("expected notes");
  expect(r.notes).toHaveLength(2);
  expect(must(r.notes[0]).id).not.toBe(must(r.notes[1]).id);
});

test("add_stores_text_untrimmed", () => {
  const store = createNoteStore(fake());
  const r = store.add("  hi \n");
  expect("notes" in r && must(r.notes[0]).text).toBe("  hi \n");
});

test("load_returns_saved_notes_in_order", () => {
  const s = fake();
  createNoteStore(s).add("hello");
  createNoteStore(s).add("world");
  const r = createNoteStore(s).load();
  expect("notes" in r && r.notes.map((n) => n.text)).toEqual(["world", "hello"]);
});

test("clear_removes_key_and_verifies_readback", () => {
  const s = fake();
  const store = createNoteStore(s);
  store.add("a");
  store.add("b");
  expect(store.clear()).toEqual({ ok: true, cleared: 2 });
  expect(s.data.has(NOTES_KEY)).toBe(false);
  expect(store.load()).toEqual({ notes: [] });
});

test("clear_with_no_key_returns_ok", () => {
  expect(createNoteStore(fake()).clear()).toEqual({ ok: true, cleared: 0 });
});

test("add_returns_storage_refused_when_set_item_throws", () => {
  const s = fake();
  s.setItem = boom;
  expect(createNoteStore(s).add("x")).toEqual({ error: "storage_refused" });
  expect(s.data.size).toBe(0);
});

test("clear_errors_when_remove_item_throws_or_readback_finds_data", () => {
  const s = fake();
  createNoteStore(s).add("keep");
  s.removeItem = boom;
  expect(createNoteStore(s).clear()).toEqual({ error: "delete_failed" });
  s.removeItem = () => undefined; // pretends to remove, data remains
  expect(createNoteStore(s).clear()).toEqual({ error: "delete_failed" });
  expect(s.data.has(NOTES_KEY)).toBe(true);
});

test("load_returns_storage_unavailable_when_access_throws", () => {
  const s = fake();
  s.getItem = boom;
  expect(createNoteStore(s).load()).toEqual({ error: "storage_unavailable" });
  expect(createNoteStore(s).add("x")).toEqual({ error: "storage_refused" });
  expect(createNoteStore(s).clear()).toEqual({ error: "delete_failed" });
});

test("unreadable_value_flagged_and_kept_aside_on_next_add", () => {
  for (const bad of [
    "{not json",
    JSON.stringify({ v: 2, notes: [] }),
    JSON.stringify({ v: 1, notes: [{ id: 1 }] }),
    "null",
  ]) {
    const s = fake({ [NOTES_KEY]: bad });
    const store = createNoteStore(s);
    expect(store.load()).toEqual({ error: "unreadable_data" });
    const r = store.add("fresh");
    expect("notes" in r && r.notes.map((n) => n.text)).toEqual(["fresh"]);
    expect(s.data.get(UNREADABLE_KEY)).toBe(bad);
    expect(store.clear()).toEqual({ ok: true, cleared: 1 });
  }
});

test("unreadable_value_cleared_counts_zero", () => {
  const s = fake({ [NOTES_KEY]: "garbage" });
  expect(createNoteStore(s).clear()).toEqual({ ok: true, cleared: 0 });
});

test("add_rereads_storage_before_writing", () => {
  const s = fake();
  const a = createNoteStore(s);
  const b = createNoteStore(s);
  a.load();
  b.add("from b");
  const r = a.add("from a");
  expect("notes" in r && r.notes.map((n) => n.text)).toEqual(["from a", "from b"]);
});

test("every_store_branch_is_exercised", () => {
  // default storage is window.localStorage, and a blocked one is reported, not thrown
  localStorage.clear();
  const store = createNoteStore();
  expect(store.load()).toEqual({ notes: [] });
  const added = store.add("real");
  expect("notes" in added && must(added.notes[0]).createdAt).toMatch(/^\d{4}-\d\d-\d\dT/);
  expect(store.clear()).toEqual({ ok: true, cleared: 1 });
  const spy = vi.spyOn(Storage.prototype, "getItem").mockImplementation(boom);
  expect(store.load()).toEqual({ error: "storage_unavailable" });
  spy.mockRestore();
});

function fakeOne(initial?: string): StoreLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  if (initial !== undefined) data.set(NOTES_KEY, initial);
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

describe("note store", () => {
  it.each([
    "null",
    "42",
    "{}",
    '{"v":2,"notes":[]}',
    '{"v":1,"notes":{}}',
    '{"v":1,"notes":[1]}',
    '{"v":1,"notes":[{"id":1}]}',
    "nope",
  ])("treats %s as unreadable", (raw) => {
    expect(createNoteStore(fakeOne(raw)).load()).toEqual({ error: "unreadable_data" });
  });

  it("keeps an unreadable value aside on the next add", () => {
    const f = fakeOne("nope");
    const r = createNoteStore(f).add("x");
    expect("notes" in r && r.notes).toHaveLength(1);
    expect(f.data.get(UNREADABLE_KEY)).toBe("nope");
  });

  it("stores text untrimmed, newest first, re-reading storage on every add", () => {
    const f = fakeOne();
    const a = createNoteStore(f);
    const b = createNoteStore(f);
    a.add(" one ");
    const r = b.add("two");
    expect("notes" in r && r.notes.map((n) => n.text)).toEqual(["two", " one "]);
  });

  it("clear reports an error when the key is still there afterwards", () => {
    const f = fakeOne('{"v":1,"notes":[]}');
    f.removeItem = () => undefined;
    expect(createNoteStore(f).clear()).toEqual({ error: "delete_failed" });
  });

  it("uses window.localStorage by default", () => {
    window.localStorage.clear();
    const s = createNoteStore();
    s.add("a");
    expect(s.load()).toMatchObject({ notes: [{ text: "a" }] });
    expect(s.clear()).toEqual({ ok: true, cleared: 1 });
    expect(s.clear()).toEqual({ ok: true, cleared: 0 });
  });
});
