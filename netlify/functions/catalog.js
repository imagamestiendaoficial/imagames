const SRC = "https://mayoristas.epicodes.com.ar/api.php";
let cache = { t: 0, body: null };

exports.handler = async () => {
  const key = process.env.MAYORISTA_KEY;
  if (!key) return out(500, { ok: false, error: "falta_key" });
  if (cache.body && Date.now() - cache.t < 60000) return { statusCode: 200, headers: H, body: cache.body };
  try {
    const r = await fetch(SRC, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "public_catalog_v1", api_key: key }),
    });
    const d = await r.json();
    if (!d.ok) return out(502, { ok: false, error: d.error || "error" });
    const img = (u) => (u ? "/api/img?u=" + encodeURIComponent(u) : null);
    const items = d.items.map((i) => ({
      provider_product_id: i.provider_product_id, provider_variant_id: i.provider_variant_id, title: i.title, platform: i.platform, license: i.license,
      price_ars: i.price_ars, regular_price_ars: i.regular_price_ars,
      on_sale: i.on_sale, offer_ends_at: i.offer_ends_at,
      available_count: i.available_count, delivery_eta: i.delivery_eta,
      sales_rank: i.sales_rank,
      cover_url: img(i.cover_url), cover_thumb_url: img(i.cover_thumb_url),
    }));
    cache = { t: Date.now(), body: JSON.stringify({ ok: true, items }) };
    return { statusCode: 200, headers: H, body: cache.body };
  } catch (e) {
    return out(502, { ok: false, error: "no_disponible" });
  }
};
const H = { "Content-Type": "application/json", "Cache-Control": "public, max-age=60" };
const out = (c, o) => ({ statusCode: c, headers: H, body: JSON.stringify(o) });

