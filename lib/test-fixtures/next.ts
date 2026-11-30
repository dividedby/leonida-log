/** The digest Next puts on the error `notFound()` or `redirect()` throws. */
export async function thrownDigest(run: () => unknown): Promise<string> {
  try {
    await run();
  } catch (error) {
    return String((error as { digest?: string }).digest);
  }
  throw new Error("did not throw");
}
