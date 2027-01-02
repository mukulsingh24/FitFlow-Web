// The mobile API verifies Firebase identity and scopes all queries to that user.
const routes: Record<string, RegExp> = {
  GET: /^(me|workouts|water\/history|weight\/history|health\/calories|notifications)$/,
  POST: /^(water|weight|workouts|v2\/sync)$/,
  PUT: /^workouts\/[1-9]\d*$/,
  DELETE: /^(water|weight|workouts)\/[1-9]\d*$/,
  PATCH: /^notifications\/(read-all|\d+\/read)$/,
};
async function forward(req: Request) {
  const path = new URL(req.url).pathname.slice("/api/".length);
  const authorization = req.headers.get("authorization");
  if (!routes[req.method]?.test(path))
    return new Response(null, { status: 404 });
  if (!authorization?.startsWith("Bearer "))
    return new Response(null, { status: 401 });
  try {
    const result = await fetch("https://fitflow-api-v2.vercel.app/" + path, {
      method: req.method,
      cache: "no-store",
      redirect: "error",
      headers: { authorization, "Content-Type": "application/json" },
      body: ["POST", "PUT"].includes(req.method) ? await req.text() : undefined,
      signal: AbortSignal.timeout(45000),
    });
    return new Response(result.body, {
      status: result.status,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response(null, { status: 502 });
  }
}
export {
  forward as GET,
  forward as POST,
  forward as PUT,
  forward as PATCH,
  forward as DELETE,
};
