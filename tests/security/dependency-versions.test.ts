// @vitest-environment node
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

type LockEntry = { version?: string };
type Lock = { packages: Record<string, LockEntry> };

const root = resolve(import.meta.dirname, "../..");
const read = (f: string) => JSON.parse(readFileSync(resolve(root, f), "utf8"));

/** Every cross-spawn entry in a lockfile, top-level and nested, as [path, version]. */
export function crossSpawnVersions(lock: Lock): [string, string][] {
  return Object.entries(lock.packages)
    .filter(([path]) => path === "node_modules/cross-spawn" || path.endsWith("/node_modules/cross-spawn"))
    .map(([path, e]) => [path, e.version ?? "0.0.0"]);
}

/** True when a.b.c is at or above the floor (plain numeric x.y.z versions). */
export function atLeast(version: string, floor: string): boolean {
  const a = version.split("-")[0].split(".").map(Number);
  const b = floor.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) > (b[i] ?? 0);
  }
  return true;
}

const below = (lock: Lock, floor: string) =>
  crossSpawnVersions(lock).filter(([, v]) => !atLeast(v, floor));

const lockfile = read("package-lock.json") as Lock;
const fakeLock = (...versions: string[]): Lock => ({
  packages: Object.fromEntries(
    versions.map((v, i) => [i === 0 ? "node_modules/cross-spawn" : `node_modules/x${i}/node_modules/cross-spawn`, { version: v }]),
  ),
});

describe("cross-spawn command-injection fixes", () => {
  it("cross_spawn_locked_at_7_1_1_or_later", () => {
    expect(crossSpawnVersions(lockfile).length).toBeGreaterThan(0);
    expect(below(lockfile, "7.1.1")).toEqual([]);
  });

  it("cross_spawn_below_fixed_version_is_rejected", () => {
    expect(below(fakeLock("7.0.6"), "7.1.1")).toHaveLength(1);
    expect(below(fakeLock("7.1.0"), "7.1.1")).toHaveLength(1);
    expect(below(fakeLock("7.1.1"), "7.1.1")).toHaveLength(0);
  });

  it("no_nested_cross_spawn_copy_below_fixed_version", () => {
    expect(below(fakeLock("7.1.1", "7.0.6"), "7.1.1")).toEqual([["node_modules/x1/node_modules/cross-spawn", "7.0.6"]]);
    for (const [path, v] of crossSpawnVersions(lockfile)) {
      expect(atLeast(v, "7.1.1"), path).toBe(true);
    }
  });

  it("cross_spawn_meets_backslash_quote_fix_floor", () => {
    for (const [path, v] of crossSpawnVersions(lockfile)) {
      expect(atLeast(v, "7.1.0"), path).toBe(true);
    }
  });

  it("cross_spawn_vulnerable_range_is_rejected", () => {
    expect(below(fakeLock("7.1.1", "7.0.9"), "7.1.0")).toHaveLength(1);
    expect(below(fakeLock("6.0.5"), "7.1.0")).toHaveLength(1);
    expect(below(fakeLock("7.1.0", "7.1.1"), "7.1.0")).toHaveLength(0);
  });
});

describe("the fix does not weaken existing checks", () => {
  it("existing_test_scripts_still_defined", () => {
    const { scripts } = read("package.json");
    expect(scripts.test).toContain("vitest run");
    expect(scripts.test).toContain("--coverage");
    expect(scripts["test:contract"]).toContain("vitest run");
  });

  it("coverage_threshold_not_lowered", () => {
    const cfg = readFileSync(resolve(root, "vite.config.ts"), "utf8");
    const m = cfg.match(/thresholds:\s*\{([^}]*)\}/);
    expect(m).not.toBeNull();
    const nums = [...m![1].matchAll(/(\w+):\s*(\d+)/g)];
    expect(nums.map((x) => x[1]).sort()).toEqual(["branches", "functions", "lines", "statements"]);
    for (const [, k, n] of nums) expect(Number(n), k).toBeGreaterThanOrEqual(90);
  });
});
