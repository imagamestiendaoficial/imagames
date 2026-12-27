const SRC = "https://mayoristas.epicodes.com.ar/api.php";

export async function onRequestGet({ env, request, waitUntil }) {
  const key = env.MAYORISTA_KEY;
  if (!key) return out({ ok: false, error: "falta_key" }, 500);

  const cache = caches.default;
  const ck = new Request(new URL("/api/catalog", request.url).toString());
  const hit = await cache.match(ck);
  if (hit) return hit;

  try {
    const r = await fetch(SRC, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "public_catalog_v1", api_key: key }),
    });
    const d = await r.json();
    if (!d.ok) return out({ ok: false, error: d.error || "error" }, 502);
    const img = (u) => (u ? "/api/img?u=" + encodeURIComponent(u) : null);
    const items = d.items.map((i) => ({
      provider_product_id: i.provider_product_id, provider_variant_id: i.provider_variant_id,
      title: i.title, platform: i.platform, license: i.license,
      price_ars: i.price_ars, regular_price_ars: i.regular_price_ars,
      on_sale: i.on_sale, offer_ends_at: i.offer_ends_at,
      available_count: i.available_count, delivery_eta: i.delivery_eta,
      sales_rank: i.sales_rank,
      cover_url: img(i.cover_url), cover_thumb_url: img(i.cover_thumb_url),
    }));
    const res = out({ ok: true, items }, 200, { "Cache-Control": "public, max-age=60" });
    waitUntil(cache.put(ck, res.clone()));
    return res;
  } catch (e) {
    return out({ ok: false, error: "no_disponible" }, 502);
  }
}

const out = (o, status = 200, h = {}) =>
  new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json", ...h } });
