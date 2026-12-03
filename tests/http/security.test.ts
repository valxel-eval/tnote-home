import { handle, loadConfig } from "../helpers/nginx";

const cfg = loadConfig();

// AC-5
test("no_credentials_gets_200_not_redirect", () => {
  for (const url of ["/", "/healthz"]) {
    const res = handle(cfg, { url });
    expect(res.status).toBe(200);
    expect(res.headers["location"]).toBeUndefined();
  }
});

test("bogus_credentials_are_ignored", () => {
  for (const url of ["/", "/healthz"]) {
    const res = handle(cfg, { url, headers: { Authorization: "Bearer nope", Cookie: "SESSION=nope" } });
    expect(res.status).toBe(200);
  }
  expect(cfg.text).not.toMatch(/auth_request|auth_basic|auth_jwt|return\s+30\d/);
});

// NFR-7
test("only_two_routes_exposed", () => {
  const exposed = cfg.server.filter(
    (n) => n.name === "location" && !n.children?.some((c) => c.name === "internal"),
  );
  expect(exposed.map((l) => l.args.join(" ")).sort()).toEqual(["/", "= /", "= /healthz"]);
  const body = handle(cfg, { url: "/" }).body;
  expect(body).not.toMatch(/\b(href|src|action)=["'](?!data:,)/i);
  expect(handle(cfg, { url: "/healthz" }).body).not.toContain("/");
});

test("request_data_never_reflected", () => {
  const marker = "m4rk3r-XYZ";
  for (const r of [
    { url: `/${marker}` },
    { url: `/?q=${marker}` },
    { url: "/", headers: { "X-Marker": marker, Referer: marker, "User-Agent": marker } },
    { url: `/healthz?x=${marker}` },
  ]) {
    const res = handle(cfg, r);
    expect(JSON.stringify({ ...res, log: "" })).not.toContain(marker);
  }
});
