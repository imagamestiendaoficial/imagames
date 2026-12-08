
 
    
const crypto = require("crypto");

const VERIFY_TOKEN = process.env.INSTAGRAM_VERIFY_TOKEN;
const ACCESS_TOKEN = process.env.INSTAGRAM_ACCESS_TOKEN;
const APP_SECRET = process.env.META_APP_SECRET;

const API_VERSION = "v27.0";
const CATALOG_URL = "https://imagames.netlify.app/api/catalog";

function normalize(value) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function distance(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);

  for (let i = 1; i <= a.length; i++) {
    let previous = row[0];
    row[0] = i;

    for (let j = 1; j <= b.length; j++) {
      const old = row[j];

      row[j] = Math.min(
        row[j] + 1,
        row[j - 1] + 1,
        previous + (a[i - 1] === b[j - 1] ? 0 : 1)
      );

      previous = old;
    }
  }

  return row[b.length];
}

const STOP = new Set([
  "el", "la", "los", "las", "de", "del", "un", "una",
  "para", "en", "juego", "tenes", "tienen", "hay",
  "quiero", "busco", "precio", "cuanto", "cuesta",
  "sale", "ps4", "ps5", "playstation", "steam",
  "xbox", "primaria", "primario", "secundaria",
  "secundario", "cuenta"
]);

function words(text) {
  return normalize(text)
    .split(" ")
    .filter(w => w.length > 2 && !STOP.has(w));
}

function similarity(query, title) {
  const q = normalize(query);
  const t = normalize(title);

  if (!q || !t) return 0;
  if (q === t || q.includes(t) || t.includes(q)) return 1;

  const qw = words(q);
  const tw = words(t);

  if (!qw.length || !tw.length) return 0;

  let hits = 0;

  for (const word of qw) {
    if (tw.some(candidate =>
      candidate === word ||
      (Math.min(candidate.length, word.length) >= 4 &&
       distance(candidate, word) <= 1)
    )) {
      hits++;
    }
  }

  const overlap = hits / Math.max(qw.length, tw.length);
  const a = qw.join("");
  const b = tw.join("");

  const textScore =
    1 - distance(a, b) / Math.max(a.length, b.length, 1);

  return Math.max(overlap, textScore * 0.85);
}

// IMPORTANTE: el precio ya viene actualizado desde la web.
// No se agrega ningún margen adicional.
function publicPrice(price) {
  const n = Number(price);

  if (!Number.isFinite(n) || n <= 0) return null;

  return Math.round(n);
}

function money(value) {
  return "$" + Math.round(value).toLocaleString("es-AR");
}

function itemLine(item) {
  const price = publicPrice(item.price_ars);

  let result = "• " + item.title;

  if (item.platform) result += " · " + item.platform;
  if (item.license) result += " · " + item.license;

  result += " — " +
    (price === null ? "precio a consultar" : money(price));

  if (item.available_count !== undefined &&
      item.available_count !== null) {
    result += Number(item.available_count) > 0
      ? " · Disponible"
      : " · Sin stock";
  }

  if (item.on_sale) result += " · EN OFERTA";

  return result;
}

async function getCatalog() {
  const response = await fetch(CATALOG_URL);

  if (!response.ok) {
    throw new Error("No se pudo consultar el catálogo");
  }

  const data = await response.json();

  if (!data || data.ok !== true || !Array.isArray(data.items)) {
    throw new Error("Catálogo inválido");
  }

  return data.items;
}

function buildReply(message, items) {
  const query = normalize(message);

  if (!query || query.length < 2) {
    return "¡Hola! Soy el asistente automático de IMA Games. 🎮 Decime qué juego buscás y para qué plataforma.";
  }

  const ranked = items
    .filter(item => item && item.title)
    .map(item => ({
      item,
      score: similarity(query, item.title)
    }))
    .sort((a, b) => b.score - a.score);

  if (!ranked.length || ranked[0].score < 0.43) {
    return "No encuentro ese juego en nuestro catálogo actual. Si querés, escribime el nombre de nuevo o decime la plataforma.";
  }

  const best = ranked[0];

  const sameTitle = items.filter(item =>
    normalize(item.title) === normalize(best.item.title)
  );

  const q = normalize(message);

  const wantsPS4 = /\bps4\b|playstation 4/.test(q);
  const wantsPS5 = /\bps5\b|playstation 5/.test(q);
  const wantsSteam = /\bsteam\b|\bpc\b/.test(q);
  const wantsXbox = /\bxbox\b/.test(q);
  const wantsPrimary = /\bprimaria\b|\bprimario\b/.test(q);
  const wantsSecondary = /\bsecundaria\b|\bsecundario\b/.test(q);

  let filtered = sameTitle.filter(item => {
    const p = normalize(item.platform);
    const l = normalize(item.license);

    if (wantsPS4 && !p.includes("ps4") && !p.includes("playstation 4")) return false;
    if (wantsPS5 && !p.includes("ps5") && !p.includes("playstation 5")) return false;
    if (wantsSteam && !p.includes("steam") && !p.includes("pc")) return false;
    if (wantsXbox && !p.includes("xbox")) return false;
    if (wantsPrimary && !l.includes("prim")) return false;
    if (wantsSecondary && !l.includes("sec")) return false;

    return true;
  });

  if (!filtered.length) filtered = sameTitle;

  filtered = filtered.slice(0, 4);

  if (best.score < 0.82) {
    return "¿Te referís a " + best.item.title + "?\n" +
      itemLine(best.item) +
      "\n\nSi es ese, confirmame escribiendo «sí».";
  }

  let reply =
    "¡Encontré " + best.item.title + " en el catálogo de IMA Games! 🎮\n\n" +
    filtered.map(itemLine).join("\n");

  if (filtered.length > 1 &&
      !wantsPS4 && !wantsPS5 && !wantsSteam &&
      !wantsXbox && !wantsPrimary && !wantsSecondary) {
    reply += "\n\n¿De qué plataforma y tipo de cuenta lo buscás?";
  } else {
    reply += "\n\nLos precios y la disponibilidad pueden cambiar. ¿Querés consultar otro juego?";
  }

  return reply;
}

function validSignature(body, signature) {
  if (!APP_SECRET || !signature || !body) return false;

  const expected = "sha256=" + crypto
    .createHmac("sha256", APP_SECRET)
    .update(body)
    .digest("hex");

  const a = Buffer.from(expected);
  const b = Buffer.from(signature);

  return a.length === b.length &&
    crypto.timingSafeEqual(a, b);
}

async function sendMessage(accountId, recipientId, text) {
  if (!ACCESS_TOKEN) throw new Error("Falta el token");

  const url =
    "https://graph.instagram.com/" +
    API_VERSION + "/" +
    encodeURIComponent(accountId) +
    "/messages";

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Authorization": "Bearer " + ACCESS_TOKEN,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      recipient: { id: recipientId },
      message: { text: text.slice(0, 950) }
    })
  });

  if (!response.ok) {
    const detail = await response.text();
    console.error("Error de Meta:", response.status, detail);
    throw new Error("No se pudo enviar el mensaje");
  }
}

exports.handler = async event => {
  if (event.httpMethod === "GET") {
    const params = event.queryStringParameters || {};

    if (
      params["hub.mode"] === "subscribe" &&
      params["hub.verify_token"] === VERIFY_TOKEN &&
      VERIFY_TOKEN
    ) {
      return {
        statusCode: 200,
        headers: { "Content-Type": "text/plain" },
        body: params["hub.challenge"] || ""
      };
    }

    return { statusCode: 403, body: "Verificación rechazada" };
  }

  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Método no permitido" };
  }

  const rawBody = event.isBase64Encoded
    ? Buffer.from(event.body || "", "base64").toString("utf8")
    : (event.body || "");

  const headers = event.headers || {};
  const signature =
    headers["x-hub-signature-256"] ||
    headers["X-Hub-Signature-256"];

  if (!validSignature(rawBody, signature)) {
    console.error("Firma de Meta inválida");
    return { statusCode: 401, body: "Firma inválida" };
  }

  try {
    const data = JSON.parse(rawBody || "{}");

    if (data.object !== "instagram") {
      return { statusCode: 404, body: "Objeto no compatible" };
    }

    for (const entry of data.entry || []) {
      const accountId = entry.id;

      for (const messaging of entry.messaging || []) {
        const incoming = messaging.message;

        if (!incoming || incoming.is_echo || !incoming.text) continue;

        const senderId = messaging.sender && messaging.sender.id;

        if (!senderId || senderId === accountId) continue;

        try {
          const catalog = await getCatalog();
          const reply = buildReply(incoming.text, catalog);

          await sendMessage(accountId, senderId, reply);
        } catch (error) {
          console.error("Error respondiendo:", error.message);
        }
      }
    }

    return { statusCode: 200, body: "EVENT_RECEIVED" };

  } catch (error) {
    console.error("Error del webhook:", error.message);
    return { statusCode: 400, body: "Solicitud inválida" };
  }
};
    
