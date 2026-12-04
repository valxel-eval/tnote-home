import { useFeature } from "./flags";
import { Notes } from "./notes/Notes";

const NOTES_FLAG = "tnote.tnote-feat-7.add-and-list-notes";

export function App() {
  const notes = useFeature(NOTES_FLAG);
  return (
    <main>
      <h1>Tiny Notes</h1>
      {notes ? <Notes /> : <p>Hello from Tiny Notes</p>}
    </main>
  );
}
