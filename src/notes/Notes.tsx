import { useCallback, useEffect, useRef, useState, type SubmitEvent } from "react";
import { isoWeek, record, type EventName, type Props } from "./instrumentation";
import { NOTES_KEY, createNoteStore, type Note, type StoreLike } from "./store";
import "./notes.css";

const GUARD_MS = 500;
const store = createNoteStore();

type Msg = { kind: "error" | "status"; text: string } | null;

export function Notes({ storage, now = () => Date.now() }: { storage?: StoreLike; now?: () => number }) {
  const s = storage ? createNoteStore(storage) : store;
  const [notes, setNotes] = useState<Note[]>([]);
  const [text, setText] = useState("");
  const [error, setError] = useState<Msg>(null);
  const [notice, setNotice] = useState<Msg>(null);
  const lastSaved = useRef(-Infinity);
  const sRef = useRef(s);
  const ev = useCallback(
    (name: EventName, props: Props = {}) => {
      record(name, props, storage);
    },
    [storage],
  );

  useEffect(() => {
    const r = sRef.current.load();
    if ("error" in r) {
      ev("notes_load_failed", { reason: r.error });
      setNotice({
        kind: "error",
        text:
          r.error === "storage_unavailable"
            ? "Notes cannot be stored in this browser. Allow site data for this page and reload."
            : "Your saved notes could not be read. Saving a new note starts a fresh list.",
      });
      ev("session_started", { stored_note_count: 0 });
      return;
    }
    setNotes(r.notes);
    ev("session_started", { stored_note_count: r.notes.length });
  }, [ev]);

  const reload = useCallback(() => {
    const r = sRef.current.load();
    if ("notes" in r) setNotes(r.notes);
  }, []);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === NOTES_KEY || e.key === null) reload();
    };
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("storage", onStorage);
    };
  }, [reload]);

  function save(e: SubmitEvent) {
    e.preventDefault();
    if (now() - lastSaved.current < GUARD_MS) return;
    if (text === "" || text.trim() === "") {
      setError({ kind: "error", text: "Type a note first" });
      ev("note_rejected", { reason: text === "" ? "empty" : "whitespace_only" });
      return;
    }
    const r = s.add(text);
    if ("error" in r) {
      setError({
        kind: "error",
        text: "This note could not be saved in this browser. Your text is still here.",
      });
      ev("note_rejected", { reason: "storage_refused" });
      return;
    }
    lastSaved.current = now();
    setNotes(r.notes);
    setText("");
    setError(null);
    setNotice(null);
    ev("note_saved", {
      note_count: r.notes.length,
      note_length: text.length,
      ...isoWeek(new Date(now())),
    });
  }

  function clearAll() {
    const r = s.clear();
    if ("error" in r) {
      setError({ kind: "error", text: "Your notes could not be deleted. Try again." });
      return;
    }
    setError(null);
    setNotice(null);
    setNotes([]);
    if (r.cleared > 0) ev("notes_cleared", { cleared_count: r.cleared });
  }

  const fieldMsg = error ?? notice;
  const describedBy =
    [fieldMsg ? "note-msg" : "", notes.length === 0 ? "note-empty" : ""].filter(Boolean).join(" ") ||
    undefined;
  return (
    <section className="notes">
      <form onSubmit={save} noValidate>
        <label htmlFor="note-text">Note</label>
        <textarea
          id="note-text"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
          }}
          aria-describedby={describedBy}
          aria-invalid={error ? true : undefined}
        />
        {fieldMsg && (
          <p id="note-msg" className={`message ${fieldMsg.kind}`} role="alert">
            {fieldMsg.text}
          </p>
        )}
        <div className="actions">
          <button type="button" onClick={clearAll}>
            Delete all notes
          </button>
          <button type="submit" className="primary">
            Save
          </button>
        </div>
      </form>
      {notes.length === 0 ? (
        <p id="note-empty" role="status" className="message">
          Your notes will appear here. Type one above and choose Save.
        </p>
      ) : (
        <ul aria-label="Saved notes">
          {notes.map((n) => (
            <li key={n.id}>{n.text}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
