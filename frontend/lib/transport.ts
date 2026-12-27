export async function apiRequest<T>(
  path: string,
  method: string,
  body: unknown,
  getToken: () => Promise<string>,
): Promise<T> {
  // The API ignores repeated key/revision pairs. Reuse the exact payload if
  // the journal write succeeded but the response was lost in transit.
  const replayable =
    method === "GET" || (method === "POST" && path === "v2/sync");
  const payload = JSON.stringify(body);
  const signal = AbortSignal.timeout(50000);
  for (let attempt = 0; ; attempt++) {
    const token = await getToken();
    const canRetry = replayable && attempt === 0;
    try {
      const res = await fetch("/api/" + path, {
        method,
        cache: "no-store",
        headers: {
          Authorization: "Bearer " + token,
          "Content-Type": "application/json",
        },
        body: payload,
        signal,
      });
      if (res.ok) return await res.json();
      if (res.status === 422) throw Error("Check the values and try again.");
      if (res.status === 401) throw Error("Please sign out and sign back in.");
      if (
        !canRetry ||
        ![502, 503, 504].includes(res.status) ||
        res.headers.has("Retry-After")
      )
        throw Error("Could not confirm the update. Refresh before retrying.");
      await res.body?.cancel();
    } catch (error) {
      if (!canRetry || signal.aborted || !(error instanceof TypeError))
        throw error;
    }
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
}
