import { readFileSync } from "node:fs";

export const html = readFileSync("index.html", "utf8");
export const conf = readFileSync("nginx.conf", "utf8");
export const headers = readFileSync("security-headers.conf", "utf8");
export const viteConfig = readFileSync("vite.config.ts", "utf8");

/** The static markup of the page: what a client sees without running any script. */
export const staticDoc = () => new DOMParser().parseFromString(html, "text/html");

/** The `log_format json` definition as one string. */
export const logFormat = () => /log_format json[^;]*;/.exec(conf)?.[0] ?? "";
