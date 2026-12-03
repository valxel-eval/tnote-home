import { staticDoc } from "../helpers";

test("page_has_lang_title_single_h1", () => {
  const doc = staticDoc();
  expect(doc.documentElement.lang).toBe("en");
  expect(doc.title.trim()).not.toBe("");
  expect(doc.querySelectorAll("h1")).toHaveLength(1);
});

test("no_keyboard_traps_or_interactive_elements", () => {
  const doc = staticDoc();
  expect(
    doc.querySelectorAll("a[href],button,input,select,textarea,[tabindex],[contenteditable]"),
  ).toHaveLength(0);
});
