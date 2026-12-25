import axios from "axios";
import { ServiceError } from "./services/errors.js";
export { isUnauthorized, isForbidden, errorStatus, errorCode } from "./services/errors.js";

const configuredBase = (import.meta.env.VITE_API_URL || "/api").trim() || "/api";
export const API_BASE = configuredBase.replace(/\/+$/, "");

export const api = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
  timeout: 30000,
});

export function apiUrl(path = "") {
  const suffix = path.startsWith("/") ? path : `/${path}`;
  return `${API_BASE}${suffix === "/" ? "" : suffix}`;
}

export function getErrorMessage(error, fallback = "Something went wrong. Please try again.") {
  if (error?.name === "ServiceError" && typeof error.message === "string" && error.message.trim()) {
    return error.message;
  }
  const data = error?.response?.data;
  if (data && typeof data === "object" && typeof data.message === "string" && data.message.trim()) {
    return data.message;
  }
  if (error?.code === "ECONNABORTED") return "The request timed out. Please try again.";
  if (error?.message === "Network Error") return "Could not reach the server. Check your connection and try again.";
  return fallback;
}

export function isAbortError(error) {
  return error?.name === "AbortError" || error?.code === "ABORT_ERR" || error?.code === 20;
}

export class StreamRequestError extends Error {
  constructor(message, { status, code } = {}) {
    super(message);
    this.name = "StreamRequestError";
    this.status = status;
    this.code = code;
  }
}

export async function streamEvents(path, { method = "POST", body, signal, onEvent } = {}) {
  const response = await fetch(apiUrl(path), {
    method,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  });

  if (!response.ok) {
    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
    throw new StreamRequestError(payload?.message || `Request failed (${response.status}).`, {
      status: response.status,
      code: payload?.code,
    });
  }

  if (!response.body) {
    throw new StreamRequestError("Your browser does not support streaming responses.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  const emit = (block) => {
    let event = "message";
    let data = "";
    for (const line of block.split(/\r?\n/)) {
      if (line.startsWith("event:")) event = line.slice(6).trim();
      else if (line.startsWith("data:")) data += line.slice(5).trim();
    }
    if (!data) return;
    let parsed = data;
    try {
      parsed = JSON.parse(data);
    } catch {
      parsed = data;
    }
    onEvent?.(event, parsed);
  };

  try {
    let reading = true;
    while (reading) {
      const { value, done } = await reader.read();
      if (done) {
        reading = false;
        break;
      }
      buffer += decoder.decode(value, { stream: true });
      let boundary = buffer.indexOf("\n\n");
      while (boundary !== -1) {
        emit(buffer.slice(0, boundary));
        buffer = buffer.slice(boundary + 2);
        boundary = buffer.indexOf("\n\n");
      }
    }
    buffer += decoder.decode();
    if (buffer.trim()) emit(buffer);
  } finally {
    reader.releaseLock();
  }
}
