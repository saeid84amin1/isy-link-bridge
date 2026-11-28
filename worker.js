
const SOURCE_CHANNEL = "hsxjdkdk";

function escapeHtml(value) {
  return value.replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function makeHtml(text, entities = []) {
  const links = entities
    .filter(e => e.type === "text_link" && e.url)
    .sort((a, b) => a.offset - b.offset);

  let result = "";
  let position = 0;

  for (const link of links) {
    const start = link.offset;
    const end = start + link.length;

    if (start < position || end > text.length) continue;

    result += escapeHtml(text.slice(position, start));
    result += `<a href="${escapeHtml(link.url)}">`;
    result += escapeHtml(text.slice(start, end));
    result += "</a>";

    position = end;
  }

  result += escapeHtml(text.slice(position));
  return result;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "GET") {
      return new Response("ISY Link Bridge is running.");
    }

    if (url.pathname !== "/telegram" || request.method !== "POST") {
      return new Response("Not found", { status: 404 });
    }

    if (
      request.headers.get("X-Telegram-Bot-Api-Secret-Token")
      !== env.TG_SECRET
    ) {
      return new Response("Unauthorized", { status: 401 });
    }

    try {
      const update = await request.json();
      const post = update.channel_post;

      if (!post || post.chat?.username !== SOURCE_CHANNEL) {
        return new Response("Ignored");
      }

      const text = post.text ?? post.caption ?? "";
      const entities = post.entities ?? post.caption_entities ?? [];

      if (!text) {
        return new Response("No text to forward");
      }

      const html = makeHtml(text, entities);

      const apiUrl =
        `https://eitaayar.ir/api/${env.EITAA_TOKEN}/sendMessage`;

      const body = new URLSearchParams({
        chat_id: env.EITAA_CHAT_ID,
        text: html,
        parse_mode: "HTML"
      });

      const response = await fetch(apiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body
      });

      const result = await response.text();

      if (!response.ok) {
        return new Response("Eitaa API error: " + result, {
          status: 502
        });
      }

      return new Response("Forwarded");
    } catch (error) {
      return new Response("Error: " + String(error), {
        status: 500
      });
    }
  }
};
