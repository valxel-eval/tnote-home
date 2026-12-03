import { handle, loadConfig } from "../helpers/nginx";

const cfg = loadConfig();

// AC-3
test("healthz_subpaths_return_404", () => {
  for (const url of ["/healthz/", "/healthz/x"]) expect(handle(cfg, { url }).status).toBe(404);
});

// AC-6
test("unknown_path_returns_404_plain", () => {
  const res = handle(cfg, { url: "/nope" });
  expect(res.status).toBe(404);
  expect(res.headers["content-type"]).toMatch(/^text\/plain/);
  expect(res.body).toBe("Not found");
});

test("error_bodies_leak_nothing", () => {
  expect(cfg.text).toMatch(/server_tokens\s+off/);
  expect(cfg.text).not.toMatch(/autoindex\s+on/);
  const res = handle(cfg, { url: "/nope" });
  const all = JSON.stringify(res);
  expect(all).not.toMatch(/nginx\/\d|\/usr\/share|\/etc\/|\bat \S+:\d+|Error:/);
  expect(res.headers["server"]).toBe("nginx");
});

test("edge_paths_return_404", () => {
  for (const url of ["/index.html", "/assets/x.js", "/favicon.ico", "/../etc/passwd", "/%2e%2e/"]) {
    expect(handle(cfg, { url }).status, url).toBe(404);
  }
});
