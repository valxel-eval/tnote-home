import { handle, loadConfig } from "../helpers/nginx";

const cfg = loadConfig();

// AC-8
test("repeated_get_root_identical_bodies", () => {
  const a = handle(cfg, { url: "/" });
  const b = handle(cfg, { url: "/" });
  expect([a.status, b.status]).toEqual([200, 200]);
  expect(a.body).toBe(b.body);
});

test("no_state_changes_after_rejected_post", () => {
  const before = handle(cfg, { url: "/" }).body;
  expect(handle(cfg, { method: "POST", url: "/", body: "note" }).status).toBe(405);
  expect(handle(cfg, { url: "/" }).body).toBe(before);
  // the container's only writable output is the access log: no body or upload directives
  expect(cfg.text).not.toMatch(/client_body_temp_path|client_body_in_file_only|dav_methods|proxy_store/);
});
