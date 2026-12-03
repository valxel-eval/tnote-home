import { verifyDevRelease } from "../../src/smoke";

const SHA = "58472d0aa1b2c3d4e5f60718293a4b5c6d7e8f90";
const ok = vi.fn(() => Promise.resolve(new Response("x", { status: 200 })));

// AC-4
test("dev_root_200_and_release_shows_merged_sha", async () => {
  await expect(
    verifyDevRelease({ baseUrl: "https://dev.example/", expectedSha: SHA, releaseTag: SHA, fetchFn: ok }),
  ).resolves.toBeUndefined();
  expect(ok).toHaveBeenCalledWith("https://dev.example/");
});

test("smoke_fails_on_sha_mismatch_or_non_200", async () => {
  await expect(
    verifyDevRelease({ baseUrl: "https://dev.example", expectedSha: SHA, releaseTag: "other", fetchFn: ok }),
  ).rejects.toThrow(/expected the merged commit/);
  const bad = vi.fn(() => Promise.resolve(new Response("no", { status: 404 })));
  await expect(
    verifyDevRelease({ baseUrl: "https://dev.example", expectedSha: SHA, releaseTag: SHA, fetchFn: bad }),
  ).rejects.toThrow(/returned 404/);
});
