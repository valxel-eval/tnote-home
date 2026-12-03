/** Post-deploy check for dev (AC-4): the page answers 200 and the dev release record shows the
 * image tag of the commit that was merged. */
export interface SmokeInput {
  /** The dev address of the deployed page, no trailing path. */
  baseUrl: string;
  /** The merged commit SHA the release must be running. */
  expectedSha: string;
  /** The image tag the dev release record shows. */
  releaseTag: string;
  fetchFn?: typeof fetch;
}

export async function verifyDevRelease({
  baseUrl,
  expectedSha,
  releaseTag,
  fetchFn = fetch,
}: SmokeInput): Promise<void> {
  if (releaseTag !== expectedSha) {
    throw new Error(`dev release runs image tag ${releaseTag}, expected the merged commit ${expectedSha}`);
  }
  const res = await fetchFn(`${baseUrl.replace(/\/+$/, "")}/`);
  if (res.status !== 200) {
    throw new Error(`GET / on dev returned ${String(res.status)}, expected 200`);
  }
}
