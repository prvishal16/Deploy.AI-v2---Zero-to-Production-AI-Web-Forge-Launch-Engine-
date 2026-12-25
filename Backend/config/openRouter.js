import { getClientUrls } from "./env.js";
import { HttpError } from "../utils/httpError.js";

function resolveProvider() {
  if (process.env.OPENROUTER_API_KEY) {
    return {
      name: "openrouter",
      url: "https://openrouter.ai/api/v1/chat/completions",
      key: process.env.OPENROUTER_API_KEY,
      model: process.env.AI_MODEL || "openai/gpt-4o-mini",
      headers: {
        "HTTP-Referer": getClientUrls()[0],
        "X-Title": "Deploy.AI",
      },
    };
  }
  if (process.env.GROQ_API_KEY) {
    return {
      name: "groq",
      url: "https://api.groq.com/openai/v1/chat/completions",
      key: process.env.GROQ_API_KEY,
      model: process.env.AI_MODEL || "llama-3.3-70b-versatile",
      headers: {},
    };
  }
  return null;
}

export function aiProviderConfigured() {
  return Boolean(resolveProvider());
}

export async function* streamCompletion({ system, user, signal, temperature = 0.6 }) {
  const provider = resolveProvider();
  if (!provider) {
    throw new HttpError(
      503,
      "AI generation is not configured on this server yet. Ask the owner to set OPENROUTER_API_KEY (or GROQ_API_KEY).",
      "AI_NOT_CONFIGURED",
    );
  }

  const timeoutMs = Number(process.env.AI_TIMEOUT_MS) || 120000;
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  const combinedSignal = signal ? AbortSignal.any([timeoutSignal, signal]) : timeoutSignal;
  const maxTokens = Number(process.env.AI_MAX_TOKENS) || 6000;

  let response;
  try {
    response = await fetch(provider.url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${provider.key}`,
        "Content-Type": "application/json",
        ...provider.headers,
      },
      body: JSON.stringify({
        model: provider.model,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        temperature,
        max_tokens: maxTokens,
        stream: true,
      }),
      signal: combinedSignal,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    if (error?.name === "TimeoutError") {
      throw new HttpError(504, "The AI provider took too long to respond. Please try again.", "AI_TIMEOUT");
    }
    throw new HttpError(502, "Could not reach the AI provider. Please try again.", "AI_UNREACHABLE");
  }

  if (!response.ok || !response.body) {
    throw new HttpError(
      502,
      `The AI provider returned an error (${response.status}). Please try again.`,
      "AI_PROVIDER_ERROR",
    );
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      let newlineIndex;
      while ((newlineIndex = buffer.indexOf("\n")) !== -1) {
        const line = buffer.slice(0, newlineIndex).trim();
        buffer = buffer.slice(newlineIndex + 1);
        if (!line.startsWith("data:")) continue;
        const payload = line.slice(5).trim();
        if (payload === "[DONE]") return;
        try {
          const parsed = JSON.parse(payload);
          const delta = parsed?.choices?.[0]?.delta?.content;
          if (delta) yield delta;
        } catch {
          // A malformed provider line is skipped; the stream continues.
        }
      }
    }
  } finally {
    try {
      reader.releaseLock();
    } catch {
      // ignore
    }
  }
}
