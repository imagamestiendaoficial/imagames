export async function onRequestGet({ request }) {
  try {
    const u = new URL(new URL(request.url).searchParams.get("u") || "");
    const h = u.hostname;
    if (u.protocol !== "https:" || !(h === "epicodes.com.ar" || h.endsWith(".epicodes.com.ar")))
      return new Response("x", { status: 400 });
    const r = await fetch(u.href, { cf: { cacheEverything: true, cacheTtl: 86400 } });
    if (!r.ok) return new Response("", { status: 404 });
    return new Response(r.body, {
      headers: { "Content-Type": r.headers.get("content-type") || "image/webp", "Cache-Control": "public, max-age=86400" },
    });
  } catch (e) {
    return new Response("x", { status: 400 });
  }
}
