const ALLOWED_MODELS = new Set([
  "gpt-image-2.6-sunburst",
  "gpt-image-2.6-flare"
]);
const ALLOWED_QUALITIES = new Set(["medium", "high"]);
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const MAX_PROMPT_CHARS = 32000;
const OPENAI_EDIT_URL = "https://api.openai.com/v1/images/edits";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";
    const corsOrigin = resolveCorsOrigin(origin, env);

    if (request.method === "OPTIONS") {
      if (corsOrigin === null) return new Response(null, { status: 403 });
      return new Response(null, { status: 204, headers: corsHeaders(corsOrigin) });
    }

    if (request.method === "GET" && url.pathname === "/health") {
      if (corsOrigin === null) return json({ error: "Origin not allowed." }, 403, "null");
      return json({
        ok: true,
        service: "little-story-lab-worker",
        authMode: "BYOK",
        keyStorage: "none"
      }, 200, corsOrigin);
    }

    if (request.method !== "POST" || url.pathname !== "/api/edit") {
      return json({ error: "Not found" }, 404, corsOrigin ?? "null");
    }

    if (corsOrigin === null) {
      return json({ error: "Origin not allowed. Check ALLOWED_ORIGIN(S)." }, 403, "null");
    }

    // BYOK: the browser supplies the current user's key for this request.
    // This Worker never reads env.OPENAI_API_KEY and never persists or logs
    // the Authorization header. Self-hosted users run this code in their account.
    const authorization = request.headers.get("Authorization") || "";
    const match = authorization.match(/^Bearer\s+(\S+)$/i);
    const userApiKey = match?.[1];

    if (!userApiKey || userApiKey.length > 2048) {
      return json({
        error: "Missing or invalid API Key. Enter your own OpenAI API Key in the website."
      }, 401, corsOrigin);
    }

    const contentLength = Number(request.headers.get("Content-Length") || 0);
    if (contentLength && contentLength > MAX_UPLOAD_BYTES + 512 * 1024) {
      return json({ error: "Request is too large. Maximum image upload size is 10 MB." }, 413, corsOrigin);
    }

    try {
      const incoming = await request.formData();
      const image = incoming.get("image");
      const prompt = String(incoming.get("prompt") || "").trim();
      const requestedModel = String(incoming.get("model") || "gpt-image-2.6-sunburst");
      const requestedQuality = String(incoming.get("quality") || "high");
      const requestedSize = String(incoming.get("size") || "1024x1536");

      if (!(image instanceof File)) {
        return json({ error: "Please upload an image file." }, 400, corsOrigin);
      }
      if (!["image/jpeg", "image/png", "image/webp"].includes(image.type)) {
        return json({ error: "Only JPG, PNG and WEBP images are supported." }, 415, corsOrigin);
      }
      if (image.size === 0 || image.size > MAX_UPLOAD_BYTES) {
        return json({ error: "Image is empty or exceeds the 10 MB upload limit." }, 413, corsOrigin);
      }
      if (!prompt || prompt.length > MAX_PROMPT_CHARS) {
        return json({ error: "Prompt is required and must be no longer than 32,000 characters." }, 400, corsOrigin);
      }

      const model = ALLOWED_MODELS.has(requestedModel) ? requestedModel : "gpt-image-2.6-sunburst";
      const quality = ALLOWED_QUALITIES.has(requestedQuality) ? requestedQuality : "high";
      const size = requestedSize === "1024x1536" ? requestedSize : "1024x1536";

      const outgoing = new FormData();
      outgoing.append("model", model);
      outgoing.append("image[]", image, safeFilename(image.name));
      outgoing.append("prompt", prompt);
      outgoing.append("quality", quality);
      outgoing.append("size", size);
      outgoing.append("output_format", "png");
      outgoing.append("n", "1");

      const upstream = await fetch(OPENAI_EDIT_URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${userApiKey}` },
        body: outgoing
      });
      const data = await upstream.json().catch(() => ({}));

      if (!upstream.ok) {
        const message = data?.error?.message || `OpenAI API request failed (${upstream.status})`;
        return json({ error: message, upstreamStatus: upstream.status }, upstream.status, corsOrigin);
      }

      const imageData = data?.data?.[0]?.b64_json;
      if (!imageData) return json({ error: "The image service returned no image data." }, 502, corsOrigin);

      return json({ image: imageData, mimeType: "image/png", model, billing: "user_api_key" }, 200, corsOrigin);
    } catch (error) {
      // Never log error objects or request headers that could contain secrets.
      return json({ error: error?.message || "Unexpected Worker error." }, 500, corsOrigin);
    }
  }
};

function resolveCorsOrigin(origin, env) {
  const configured = String(env.ALLOWED_ORIGINS || env.ALLOWED_ORIGIN || "*")
    .split(",").map(value => value.trim()).filter(Boolean);
  if (configured.includes("*")) return "*";
  if (!origin) return "*";
  return configured.includes(origin) ? origin : null;
}

function safeFilename(name) {
  const cleaned = String(name || "reference-image").replace(/[^\w.\-]/g, "_").slice(0, 100);
  return cleaned || "reference-image";
}

function corsHeaders(origin) {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
    "Cache-Control": "no-store"
  };
}

function json(payload, status, origin) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...corsHeaders(origin) }
  });
}
