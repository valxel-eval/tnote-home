// A small interpreter for the subset of nginx configuration that nginx.conf uses (exact and prefix
// locations, add_header, return, try_files, charset, `if` on the request method, map, log_format).
// The tests run without Docker or an nginx binary, so they run the repo's own config through this
// instead; the real server is exercised by the post-deploy checks (e2e/ and src/smoke.ts).
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "../..");
export const read = (file: string): string => readFileSync(path.join(root, file), "utf8");

interface Node {
  name: string;
  args: string[];
  children?: Node[];
}

function tokenize(text: string): string[] {
  const out: string[] = [];
  let i = 0;
  while (i < text.length) {
    const c = text.charAt(i);
    if (/\s/.test(c)) i++;
    else if (c === "#") while (i < text.length && text.charAt(i) !== "\n") i++;
    else if (c === ";") {
      out.push(";");
      i++;
    } else if (c === '"' || c === "'") {
      let j = i + 1;
      while (text.charAt(j) !== c) j += text.charAt(j) === "\\" ? 2 : 1;
      out.push("\uE000" + text.slice(i + 1, j));
      i = j + 1;
    } else {
      let j = i;
      while (j < text.length && !/[\s;]/.test(text.charAt(j))) j++;
      out.push(text.slice(i, j));
      i = j;
    }
  }
  return out;
}

function parse(text: string): Node[] {
  const tokens = tokenize(text);
  let pos = 0;
  const block = (): Node[] => {
    const nodes: Node[] = [];
    while (pos < tokens.length && tokens[pos] !== "}") {
      const name = tokens[pos++] ?? "";
      const args: string[] = [];
      while (tokens[pos] !== ";" && tokens[pos] !== "{") args.push(tokens[pos++] ?? "");
      if (tokens[pos++] === "{") {
        const children = block();
        pos++; // the closing brace
        nodes.push({ name, args, children });
      } else nodes.push({ name, args });
    }
    return nodes;
  };
  return block();
}

const plain = (s: string): string => s.replace(/^\uE000/, "");

function inlineIncludes(nodes: Node[]): Node[] {
  return nodes.flatMap((n): Node[] => {
    if (n.name === "include") {
      const file = plain(n.args[0] ?? "");
      return inlineIncludes(parse(read(path.basename(file))));
    }
    return n.children ? [{ ...n, children: inlineIncludes(n.children) }] : [n];
  });
}

export interface MapRule {
  regex?: RegExp;
  exact?: string;
  value: string;
}
export interface Config {
  tree: Node[];
  maps: Record<string, { source: string; rules: MapRule[] }>;
  logFormat: string;
  server: Node[];
  text: string;
}

export function loadConfig(file = "nginx.conf"): Config {
  const text = read(file);
  const tree = inlineIncludes(parse(text));
  const maps: Config["maps"] = {};
  for (const n of tree.filter((x) => x.name === "map")) {
    maps[(n.args[1] ?? "").slice(1)] = {
      source: (n.args[0] ?? "").slice(1),
      rules: (n.children ?? []).map((r) => {
        const key = plain(r.name);
        const value = r.args.map(plain).join("");
        if (key === "default") return { value };
        return key.startsWith("~") ? { regex: new RegExp(key.slice(1)), value } : { exact: key, value };
      }),
    };
  }
  const lf = tree.find((x) => x.name === "log_format");
  const server = tree.find((x) => x.name === "server")?.children ?? [];
  return { tree, maps, logFormat: lf ? lf.args.slice(2).map(plain).join("") : "", server, text };
}

export interface Request {
  method?: string;
  url: string;
  headers?: Record<string, string>;
  body?: string;
  requestTime?: string;
}
export interface Response {
  status: number;
  headers: Record<string, string>;
  body: string;
  log: string;
}

function mapValue(cfg: Config, name: string, vars: Record<string, string>): string {
  const m = cfg.maps[name];
  if (!m) return "";
  const input = vars[m.source] ?? "";
  const resolve = (v: string, groups: string[]): string =>
    v
      .replace(/\$(\d)/g, (_, d: string) => groups[Number(d)] ?? "")
      .replace(/\$(\w+)/g, (_, k: string) => vars[k] ?? "");
  for (const r of m.rules) {
    if (r.exact !== undefined && r.exact === input) return resolve(r.value, []);
    if (r.regex) {
      const hit = r.regex.exec(input);
      if (hit) return resolve(r.value, [...hit]);
    }
  }
  return resolve(m.rules.find((r) => r.regex === undefined && r.exact === undefined)?.value ?? "", []);
}

export function handle(cfg: Config, req: Request): Response {
  const method = req.method ?? "GET";
  const [rawPath = "/"] = req.url.split("?");
  let uri = path.posix.normalize(decodeURIComponent(rawPath)).replace(/\/{2,}/g, "/");
  if (rawPath.endsWith("/") && !uri.endsWith("/")) uri += "/";
  // nginx answers a path that climbs above the root with 400; `error_page 400 =404 /__404` maps it.
  const climbs = decodeURIComponent(rawPath)
    .split("/")
    .reduce((depth, seg) => (seg === ".." ? depth - 1 : seg && seg !== "." ? depth + 1 : depth), 0);
  const all = cfg.server.filter((n) => n.name === "location");
  const isPublic = (n: Node): boolean => !n.children?.some((c) => c.name === "internal");
  if (climbs < 0) uri = "/__404";
  const loc =
    all.find((l) => l.args[0] === "=" && l.args[1] === uri && (climbs < 0 || isPublic(l))) ??
    all.find((l) => isPublic(l) && l.args.length === 1 && l.args[0] === "/");
  const state = {
    status: 0,
    body: "",
    type: "application/octet-stream",
    charset: false,
    headers: [] as [string, string][],
    done: false,
  };
  const addHeaders = (nodes: Node[]): [string, string][] =>
    nodes.filter((n) => n.name === "add_header").map((n) => [plain(n.args[0] ?? ""), plain(n.args[1] ?? "")]);
  state.headers = addHeaders(cfg.server);

  const run = (nodes: Node[]): void => {
    const own = addHeaders(nodes);
    if (own.length) state.headers = own;
    for (const n of nodes) {
      if (state.done) return;
      if (n.name === "default_type") state.type = n.args[0] ?? state.type;
      else if (n.name === "charset") state.charset = true;
      else if (n.name === "if") {
        const cond = n.args.join(" ").replace(/^\(/, "").replace(/\)$/, "");
        const m = /^\$request_method !~ (.+)$/.exec(cond);
        if (m && !new RegExp(m[1] ?? "").test(method)) run(n.children ?? []);
      } else if (n.name === "return") {
        state.status = Number(n.args[0]);
        state.body = plain(n.args[1] ?? "");
        state.done = true;
      } else if (n.name === "try_files") {
        const file = n.args[0] ?? "";
        state.status = 200;
        state.body = read(file.replace(/^\//, ""));
        state.type = "text/html";
        state.done = true;
      }
    }
  };
  run(loc?.children ?? []);

  const headers: Record<string, string> = {};
  for (const [k, v] of state.headers) headers[k.toLowerCase()] = v;
  headers["content-type"] = state.charset ? `${state.type}; charset=utf-8` : state.type;
  headers["server"] = /server_tokens\s+off/.test(cfg.text) ? "nginx" : "nginx/1.31.0";

  const lower: Record<string, string> = {};
  for (const [k, v] of Object.entries(req.headers ?? {})) lower[k.toLowerCase()] = v;
  const vars: Record<string, string> = {
    http_traceparent: lower["traceparent"] ?? "",
    request_id: randomBytes(16).toString("hex"),
    request_time: req.requestTime ?? "0.003",
    request_method: method,
    uri,
    status: String(state.status),
    time_iso8601: new Date().toISOString(),
  };
  vars["trace_id"] = mapValue(cfg, "trace_id", vars);
  vars["duration_ms"] = mapValue(cfg, "duration_ms", vars);
  const log = cfg.logFormat.replace(/\$(\w+)/g, (_, k: string) => {
    const v = vars[k] ?? "";
    return JSON.stringify(v).slice(1, -1);
  });
  return { status: state.status, headers, body: method === "HEAD" ? "" : state.body, log };
}
