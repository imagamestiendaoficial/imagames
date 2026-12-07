
const VERIFY_TOKEN = process.env.INSTAGRAM_VERIFY_TOKEN;

exports.handler = async (event) => {
  // Verificación inicial de Meta
  if (event.httpMethod === "GET") {
    const params = event.queryStringParameters || {};

    const mode = params["hub.mode"];
    const token = params["hub.verify_token"];
    const challenge = params["hub.challenge"];

    if (
      mode === "subscribe" &&
      token &&
      VERIFY_TOKEN &&
      token === VERIFY_TOKEN
    ) {
      return {
        statusCode: 200,
        headers: { "Content-Type": "text/plain" },
        body: challenge || "",
      };
    }

    return {
      statusCode: 403,
      body: "Verificación rechazada",
    };
  }

  // Recepción de mensajes de Instagram
  if (event.httpMethod === "POST") {
    try {
      const data = JSON.parse(event.body || "{}");

      if (data.object !== "instagram") {
        return {
          statusCode: 404,
          body: "Objeto no compatible",
        };
      }

      for (const entry of data.entry || []) {
        for (const messaging of entry.messaging || []) {
          const message = messaging.message;

          if (!message || message.is_echo) continue;

          const senderId = messaging.sender?.id;
          const text = message.text || "";

          if (!senderId || !text) continue;

          console.log("Mensaje recibido de Instagram:", {
            senderId,
            text,
          });

          // Aquí conectaremos el catálogo y las respuestas automáticas.
        }
      }

      return {
        statusCode: 200,
        body: "EVENT_RECEIVED",
      };
    } catch (error) {
      console.error("Error procesando webhook:", error);

      return {
        statusCode: 400,
        body: "Solicitud inválida",
      };
    }
  }

  return {
    statusCode: 405,
    headers: { Allow: "GET, POST" },
    body: "Método no permitido",
  };
};
