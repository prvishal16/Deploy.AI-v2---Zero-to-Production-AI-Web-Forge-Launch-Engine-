const VERSION = "v1";
const MAX_ENCODED_CHARS = 60000;

export class ShareError extends Error {
  constructor(message) {
    super(message);
    this.name = "ShareError";
  }
}

function base64UrlEncode(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlDecode(text) {
  const base64 = text.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function collectStream(readable) {
  const reader = readable.getReader();
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    total += value.length;
    if (total > 8_000_000) throw new ShareError("Compressed payload is too large to share.");
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

async function pipeThrough(stream, bytes) {
  const writer = stream.writable.getWriter();
  const collected = collectStream(stream.readable);
  await writer.write(bytes).catch(() => {});
  await writer.close().catch(() => {});
  return collected;
}

async function compressBytes(bytes) {
  if (typeof CompressionStream === "undefined") throw new ShareError("Compression is not available in this browser.");
  return pipeThrough(new CompressionStream("deflate-raw"), bytes);
}

async function decompressBytes(bytes) {
  if (typeof DecompressionStream === "undefined") throw new ShareError("Decompression is not available in this browser.");
  return pipeThrough(new DecompressionStream("deflate-raw"), bytes);
}

export async function encodeShare(html) {
  const bytes = new TextEncoder().encode(html);
  let payload;
  if (typeof CompressionStream === "function") {
    payload = "z" + base64UrlEncode(await compressBytes(bytes));
  } else {
    payload = "r" + base64UrlEncode(bytes);
  }
  if (payload.length > MAX_ENCODED_CHARS) {
    throw new ShareError("This page is too large for a share link. Download the HTML file instead.");
  }
  return payload;
}

export async function decodeShare(hash) {
  const raw = String(hash || "").replace(/^#/, "");
  if (!raw.startsWith(`${VERSION}.`)) {
    throw new ShareError("This share link is incomplete or damaged. Open it again from the app or ask the owner to share it again.");
  }
  const payload = raw.slice(`${VERSION}.`.length);
  const kind = payload[0];
  const data = payload.slice(1);
  const bytes = base64UrlDecode(data);
  const decoded = kind === "z" ? await decompressBytes(bytes) : bytes;
  return new TextDecoder().decode(decoded);
}

export async function buildShareUrl(htmlOrPromise) {
  // Accepts a promise so callers can await encoding before pushing history.
  const payload = htmlOrPromise instanceof Promise ? await htmlOrPromise : htmlOrPromise;
  return encodeShare(payload).then(
    (payload) => `${window.location.origin}/p#${VERSION}.${payload}`,
  );
}
