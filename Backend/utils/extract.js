export default function extractHtml(raw) {
  if (!raw || typeof raw !== "string") return "";

  let text = raw.trim();
  text = text.replace(/^```(?:html|HTML)?\s*/, "").replace(/\s*```\s*$/, "").trim();

  if (text.startsWith("{")) {
    try {
      const start = text.indexOf("{");
      const end = text.lastIndexOf("}");
      const parsed = JSON.parse(text.slice(start, end + 1));
      if (parsed && typeof parsed.code === "string") {
        text = parsed.code.trim();
      }
    } catch {
      // Not JSON; continue treating the text as HTML.
    }
  }

  const doctype = text.search(/<!doctype html/i);
  const htmlTag = text.search(/<html[\s>]/i);
  const start = doctype !== -1 ? doctype : htmlTag;
  if (start > 0) text = text.slice(start);

  return text.trim();
}

export function isUsableHtml(code) {
  if (!code || typeof code !== "string") return false;
  if (code.length < 60) return false;
  return /<html[\s>]/i.test(code) || /<body[\s>]/i.test(code);
}

export function createLeadingFenceFilter() {
  let buffer = "";
  let decided = false;

  return function filterLeadingFence(chunk) {
    if (decided) return chunk;
    buffer += chunk;
    if (/^\s*$/.test(buffer)) return "";
    let out = buffer.replace(/^\s+/, "");
    if (out.startsWith("```") && !out.includes("\n")) return "";
    const fence = out.match(/^```[a-zA-Z]*[ \t]*\r?\n?/);
    if (fence) out = out.slice(fence[0].length);
    buffer = out;
    decided = true;
    return out;
  };
}
