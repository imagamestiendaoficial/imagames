// Sirve las portadas desde tu propio dominio.
exports.handler = async (event) => {
  try {
    const u = new URL(event.queryStringParameters.u || "");
    if (u.protocol !== "https:" || !u.hostname.endsWith("epicodes.com.ar")) return { statusCode: 400, body: "x" };
    const r = await fetch(u.href);
    if (!r.ok) return { statusCode: 404, body: "" };
    const buf = Buffer.from(await r.arrayBuffer());
    return {
      statusCode: 200, isBase64Encoded: true, body: buf.toString("base64"),
      headers: { "Content-Type": r.headers.get("content-type") || "image/webp", "Cache-Control": "public, max-age=86400" },
    };
  } catch (e) { return { statusCode: 400, body: "x" }; }
};

