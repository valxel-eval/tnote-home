import { checkDev, type Fetch } from "./check";

const respond =
  (status: number, tag: string): Fetch =>
  (url) =>
    Promise.resolve({ status, text: () => Promise.resolve(url.endsWith("/release") ? tag : "<html>") });

test("dev_root_200_and_release_shows_merged_sha", async () => {
  await expect(
    checkDev(respond(200, "abc123"), "http://dev/", "http://dev/release", "abc123"),
  ).resolves.toBeUndefined();
});

test("smoke_fails_on_sha_mismatch_or_non_200", async () => {
  await expect(checkDev(respond(200, "old"), "http://dev/", "http://dev/release", "abc123")).rejects.toThrow(
    /expected abc123/,
  );
  await expect(
    checkDev(respond(502, "abc123"), "http://dev/", "http://dev/release", "abc123"),
  ).rejects.toThrow(/502/);
});
