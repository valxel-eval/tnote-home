import { NOTES_KEY, UNREADABLE_KEY, createNoteStore, type StoreLike } from "./store";

function fake(initial?: string): StoreLike & { data: Map<string, string> } {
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
    expect(createNoteStore(fake(raw)).load()).toEqual({ error: "unreadable_data" });
  });

  it("keeps an unreadable value aside on the next add", () => {
    const f = fake("nope");
    const r = createNoteStore(f).add("x");
    expect("notes" in r && r.notes).toHaveLength(1);
    expect(f.data.get(UNREADABLE_KEY)).toBe("nope");
  });

  it("stores text untrimmed, newest first, re-reading storage on every add", () => {
    const f = fake();
    const a = createNoteStore(f);
    const b = createNoteStore(f);
    a.add(" one ");
    const r = b.add("two");
    expect("notes" in r && r.notes.map((n) => n.text)).toEqual(["two", " one "]);
  });

  it("clear reports an error when the key is still there afterwards", () => {
    const f = fake('{"v":1,"notes":[]}');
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
