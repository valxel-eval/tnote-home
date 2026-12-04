// AC-21: the template's entry and deployment files are unchanged by this feature.
import { execFileSync } from "node:child_process";

const FROZEN = ["index.html", "src/main.tsx", "Dockerfile", "workload.yaml"];

function git(...args: string[]): string {
  return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
}

function baseRef(): string | null {
  for (const ref of [process.env.BASE_REF, "origin/main", "main"]) {
    if (!ref) continue;
    try {
      git("rev-parse", "--verify", `${ref}^{commit}`);
      return ref;
    } catch {
      // try the next candidate
    }
  }
  return null;
}

describe("template files", () => {
  it("frozen_template_files_unchanged", () => {
    const base = baseRef();
    // A checkout without the base branch (a shallow clone) can't be compared: fail loudly in CI.
    if (!base) throw new Error("No base branch to compare with: fetch origin/main or set BASE_REF");
    const mergeBase = git("merge-base", base, "HEAD");
    expect(git("diff", "--name-only", mergeBase, "--", ...FROZEN)).toBe("");
    expect(git("status", "--porcelain", "--", ...FROZEN)).toBe("");
  });
});
