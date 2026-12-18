import { createClient } from "npm:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Expose-Headers": "Retry-After",
  "Vary": "Origin",
};

function json(data: unknown, status = 200, extraHeaders: Record<string, string> = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, ...extraHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}
function redactCredentialText(value: unknown, apiKey: string): string {
  let text = String(value ?? "");
  if (apiKey) text = text.split(apiKey).join("[redacted]");
  return text
    .replace(/Bearer\s+[^\s"']+/gi, "Bearer [redacted]")
    .replace(/(?:sk|rk|key)-[A-Za-z0-9_-]{8,}/g, "[redacted]")
    .slice(0, 300);
}
function normalizeEndpoint(value: unknown): string {
  const raw = String(value ?? "").trim();
  const url = new URL(raw);
  if (url.protocol !== "https:" || url.username || url.password) throw new Error("Endpoint must use HTTPS and cannot embed credentials");
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal") || /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith("["))
    throw new Error("Local and IP endpoints are not allowed for server-side key proxying");
  url.hash = "";
  url.search = "";
  return url.toString().replace(/\/+$/, "");
}
function providerUrl(provider: string, endpoint: string, model: string, stream: boolean, key: string): string {
  const base = endpoint.replace(/\/+$/, "");
  if (provider === "anthropic") return (base.endsWith("/v1") ? base : base + "/v1") + "/messages";
  if (provider === "gemini") {
    const root = base.endsWith("/v1beta") ? base : base + "/v1beta";
    const action = stream ? "streamGenerateContent?alt=sse" : "generateContent";
    return root + "/models/" + encodeURIComponent(model.replace(/^models\//, "")) + ":" + action + (stream ? "&" : "?") + "key=" + encodeURIComponent(key);
  }
  return base + "/chat/completions";
}
function providerHeaders(provider: string, key: string): Record<string, string> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (provider === "anthropic") {
    headers["x-api-key"] = key;
    headers["anthropic-version"] = "2023-06-01";
  } else if (provider !== "gemini") {
    headers.Authorization = "Bearer " + key;
    if (provider === "openrouter") {
      headers["HTTP-Referer"] = "https://jiuwo.app";
      headers["X-Title"] = "酒窝";
    }
  }
  return headers;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  if (!SUPABASE_URL || !SERVICE_KEY || !ANON_KEY) return json({ error: "server_not_configured" }, 503);

  const authHeader = req.headers.get("Authorization") ?? "";
  const accessToken = authHeader.replace(/^Bearer\s+/i, "").trim();
  if (!accessToken) return json({ error: "authentication_required" }, 401);

  const userClient = createClient(SUPABASE_URL, ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: "Bearer " + accessToken } },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user) return json({ error: "invalid_session" }, 401);
  const userId = userData.user.id;
  const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let input: Record<string, unknown>;
  try {
    const length = Number(req.headers.get("content-length") || 0);
    if (length > 2_000_000) return json({ error: "request_too_large" }, 413);
    input = await req.json();
  } catch {
    return json({ error: "invalid_json" }, 400);
  }
  const action = String(input.action || "");

  if (action === "list") {
    const { data, error } = await admin.from("user_model_api_secrets")
      .select("profile_id,provider,endpoint,model,updated_at")
      .eq("user_id", userId);
    if (error) return json({ error: "vault_list_failed" }, 500);
    return json({ profiles: data ?? [] });
  }

  if (action === "save") {
    const profileId = String(input.profile_id || "").trim();
    const provider = String(input.provider || "");
    let endpoint = "";
    try { endpoint = normalizeEndpoint(input.endpoint); } catch (error) { return json({ error: (error as Error).message }, 400); }
    const model = String(input.model || "").trim();
    const apiKey = String(input.api_key || "");
    if (!/^[a-zA-Z0-9._:-]{1,120}$/.test(profileId) || !model || model.length > 200 || apiKey.length < 8 || apiKey.length > 8192)
      return json({ error: "invalid_profile_or_credential" }, 400);
    if (!["openai-compatible", "custom-openai-compatible", "openrouter", "anthropic", "gemini"].includes(provider))
      return json({ error: "unsupported_provider" }, 400);
    const { data, error } = await admin.rpc("store_user_model_api_secret", {
      p_user_id: userId, p_profile_id: profileId, p_provider: provider,
      p_endpoint: endpoint, p_model: model, p_api_key: apiKey,
    });
    if (error) return json({ error: "vault_save_failed", detail: error.message }, 500);
    return json({ saved: true, profile: data });
  }

  if (action === "delete") {
    const profileId = String(input.profile_id || "").trim();
    if (!/^[a-zA-Z0-9._:-]{1,120}$/.test(profileId)) return json({ error: "invalid_profile_id" }, 400);
    const { data, error } = await admin.rpc("delete_user_model_api_secret", { p_user_id: userId, p_profile_id: profileId });
    if (error) return json({ error: "vault_delete_failed" }, 500);
    return json({ deleted: !!data });
  }

  if (action === "models") {
    const profileId = String(input.profile_id || "").trim();
    if (!/^[a-zA-Z0-9._:-]{1,120}$/.test(profileId)) return json({ error: "invalid_profile_id" }, 400);
    const { data: rows, error } = await admin.rpc("read_user_model_api_secret", {
      p_user_id: userId, p_profile_id: profileId,
    });
    const credential = Array.isArray(rows) ? rows[0] : null;
    if (error || !credential?.api_key) return json({ error: "secure_key_not_found" }, 404);
    let endpoint = "";
    try { endpoint = normalizeEndpoint(credential.endpoint); } catch { return json({ error: "stored_endpoint_invalid" }, 400); }
    const provider = String(credential.provider || "");
    let url = "";
    const headers: Record<string, string> = { Accept: "application/json" };
    if (provider === "anthropic") {
      url = (endpoint.endsWith("/v1") ? endpoint : endpoint + "/v1") + "/models";
      headers["x-api-key"] = credential.api_key;
      headers["anthropic-version"] = "2023-06-01";
    } else if (provider === "gemini") {
      const root = endpoint.endsWith("/v1beta") ? endpoint : endpoint + "/v1beta";
      url = root + "/models";
      headers["x-goog-api-key"] = credential.api_key;
    } else if (["openai-compatible", "custom-openai-compatible", "openrouter"].includes(provider)) {
      url = endpoint + "/models";
      headers.Authorization = "Bearer " + credential.api_key;
      if (provider === "openrouter") {
        headers["HTTP-Referer"] = "https://jiuwo.app";
        headers["X-Title"] = "酒窝";
      }
    } else {
      return json({ error: "unsupported_provider" }, 400);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    try {
      const upstream = await fetch(url, { method: "GET", headers, signal: controller.signal, redirect: "error" });
      if (!upstream.ok) {
        const detail = redactCredentialText(await upstream.text(), credential.api_key);
        const retryAfter = upstream.headers.get("retry-after");
        return json({ error: "provider_models_failed", status: upstream.status, detail }, upstream.status, retryAfter ? { "Retry-After": retryAfter } : {});
      }
      const payload = await upstream.json();
      const items = provider === "gemini" ? (payload.models ?? []) : (payload.data ?? payload.models ?? []);
      const models = Array.isArray(items) ? items.map((item: Record<string, unknown> | string) => {
        const rawId = typeof item === "string" ? item : String(item.id ?? item.name ?? "");
        const id = provider === "gemini" && rawId.startsWith("models/") ? rawId.slice(7) : rawId;
        if (!id || id.length > 200) return null;
        const meta = typeof item === "string" ? {} : item;
        const architecture = (meta.architecture && typeof meta.architecture === "object") ? meta.architecture as Record<string, unknown> : {};
        const inputModalities = Array.isArray(architecture.input_modalities) ? architecture.input_modalities.map(String) : [];
        const outputModalities = Array.isArray(architecture.output_modalities) ? architecture.output_modalities.map(String) : [];
        const supported = Array.isArray(meta.supported_parameters) ? meta.supported_parameters.map(String) : [];
        const methods = Array.isArray(meta.supportedGenerationMethods) ? meta.supportedGenerationMethods.map(String) : [];
        const capabilities: string[] = [];
        if (provider === "gemini") {
          if (methods.some((value) => value.toLowerCase().includes("generatecontent"))) capabilities.push("text");
          if (methods.some((value) => /embedcontent|batchembedcontents/i.test(value))) capabilities.push("embeddings");
        }
        if (provider === "openrouter") {
          if (inputModalities.includes("text")) capabilities.push("text");
          if (inputModalities.includes("image")) capabilities.push("vision");
          if (inputModalities.includes("audio")) capabilities.push("audioInput");
          if (outputModalities.includes("image")) capabilities.push("imageGeneration");
          if (outputModalities.includes("audio")) capabilities.push("audioOutput");
          if (supported.includes("tools")) capabilities.push("tools");
          if (supported.includes("response_format")) capabilities.push("json");
        }
        const contextWindow = Number(meta.input_token_limit ?? meta.context_length ?? 0) || 0;
        if (contextWindow >= 128000) capabilities.push("longContext");
        return {
          id,
          contextWindow,
          maxTokens: Number(meta.output_token_limit ?? meta.max_output_tokens ?? 0) || 0,
          inputPricePerMillion: Number((meta.pricing as Record<string, unknown> | undefined)?.prompt ?? 0) * 1000000,
          outputPricePerMillion: Number((meta.pricing as Record<string, unknown> | undefined)?.completion ?? 0) * 1000000,
          capabilities,
          source: "provider-metadata",
        };
      }).filter(Boolean).slice(0, 500) : [];
      return json({ models });
    } catch (error) {
      return json({ error: controller.signal.aborted ? "provider_models_timeout" : "provider_models_request_failed" }, 502);
    } finally {
      clearTimeout(timer);
    }
  }

  if (action === "proxy") {
    const profileId = String(input.profile_id || "").trim();
    const model = String(input.model || "").trim();
    const stream = !!input.stream;
    const body = input.body;
    if (!/^[a-zA-Z0-9._:-]{1,120}$/.test(profileId) || !model || model.length > 200 || !body || typeof body !== "object")
      return json({ error: "invalid_proxy_request" }, 400);
    const { data: rows, error } = await admin.rpc("read_user_model_api_secret", {
      p_user_id: userId, p_profile_id: profileId,
    });
    const credential = Array.isArray(rows) ? rows[0] : null;
    if (error || !credential?.api_key) return json({ error: "secure_key_not_found" }, 404);
    let endpoint = "";
    try { endpoint = normalizeEndpoint(credential.endpoint); } catch { return json({ error: "stored_endpoint_invalid" }, 400); }
    const provider = String(credential.provider || "");
    const url = providerUrl(provider, endpoint, model, stream, credential.api_key);
    const headers = providerHeaders(provider, credential.api_key);
    try {
      const upstream = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal: req.signal,
        redirect: "error",
      });
      if (!upstream.ok) {
        const detail = redactCredentialText(await upstream.text(), credential.api_key);
        const retryAfter = upstream.headers.get("retry-after");
        return json({ error: "provider_request_failed", status: upstream.status, detail }, upstream.status, retryAfter ? { "Retry-After": retryAfter } : {});
      }
      const responseHeaders = new Headers(corsHeaders);
      responseHeaders.set("Cache-Control", "no-store");
      responseHeaders.set("Content-Type", upstream.headers.get("content-type") || "application/json");
      responseHeaders.set("X-Content-Type-Options", "nosniff");
      return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
    } catch {
      return json({ error: "provider_request_failed" }, 502);
    }
  }

  return json({ error: "unknown_action" }, 400);
});
