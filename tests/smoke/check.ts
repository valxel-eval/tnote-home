export type Fetch = (url: string) => Promise<{ status: number; text(): Promise<string> }>;

/** Post-deploy check: GET / answers 200 and the dev release record carries the merged commit SHA. */
export async function checkDev(fetchFn: Fetch, devUrl: string, releaseUrl: string, expectedSha: string) {
  const root = await fetchFn(devUrl);
  if (root.status !== 200) throw new Error(`GET / returned ${String(root.status)}`);
  const tag = (await (await fetchFn(releaseUrl)).text()).trim();
  if (tag !== expectedSha) throw new Error(`release shows ${tag}, expected ${expectedSha}`);
}
