export const MAX_PROMPT_CHARS = 2000;
export const MAX_CODE_CHARS_FOR_AI = 80000;

export const STYLE_OPTIONS = {
  bold: "Bold and high-contrast: strong typographic scale, saturated accent colour, confident blocks of colour.",
  minimal: "Minimal and calm: generous whitespace, restrained neutral palette, one accent colour.",
  playful: "Playful and friendly: rounded corners, lively accent colours, warm copy.",
  editorial: "Editorial: magazine-style grid, large serif headlines, strong imagery.",
  dark: "Dark: deep charcoal background, bright accessible accents, crisp contrast.",
};

const GENERATE_SYSTEM_PROMPT = `You are a senior frontend engineer and product designer. You build complete, production-quality websites as ONE self-contained HTML file.

Hard rules:
- Return ONLY the HTML document. Start with <!DOCTYPE html> and end with </html>. No markdown fences, no commentary, no JSON wrapper.
- One file: one <style> tag and one <script> tag, both inline. No external CSS, JS or font libraries. System font stack only.
- Fully responsive: mobile (<768px), tablet (768-1024px) and desktop (>1024px). No horizontal scrolling at 360px. Touch-friendly buttons.
- Real, specific, business-ready copy for the user's request. No lorem ipsum and no placeholder "coming soon" sections.
- Working interactions: navigation between sections/pages switches with JS, active nav state updates, forms validate in JS, buttons do something visible.
- At least one section must be visible on load (never hide all content behind display:none without an active class).
- Images (when needed) may only come from https://images.unsplash.com/ and every URL must include ?auto=format&fit=crop&w=1200&q=80. Always set alt text and max-width:100%.
- Accessible: semantic landmarks, labelled controls, visible focus styles, sufficient colour contrast.
- Do not include analytics, tracking pixels, iframes, or external form submissions.`;

export function buildGenerateMessages(prompt, styleId) {
  const styleLine = styleId && STYLE_OPTIONS[styleId] ? `\nVisual direction: ${STYLE_OPTIONS[styleId]}` : "";
  return {
    system: `${GENERATE_SYSTEM_PROMPT}${styleLine}`,
    user: `Build a website from this request:\n\n<<<\n${prompt}\n>>>\n\nReturn the complete HTML document now.`,
  };
}

export function buildUpdateMessages(currentCode, prompt) {
  const system = `You are a senior frontend engineer. Update an existing single-file website exactly as the user asks.

Rules:
- Return ONLY the full updated HTML document, starting with <!DOCTYPE html> and ending with </html>. No markdown fences, no commentary, no JSON wrapper.
- Keep every existing section and feature unless the request explicitly removes or replaces it.
- Apply only the requested change. Keep the page responsive at 360px, 768px and 1024px+ with no horizontal scroll.
- Keep one inline <style> and one inline <script>; no external libraries.
- Keep interactions working and at least one section visible on load.`;

  return {
    system,
    user: `CURRENT HTML:\n<<<\n${currentCode}\n>>>\n\nREQUESTED CHANGE:\n<<<\n${prompt}\n>>>\n\nReturn the complete updated HTML document now.`,
  };
}

export function makeTitleFromPrompt(prompt) {
  const firstLine = String(prompt || "")
    .split(/\n|\.(?:\s|$)/)[0]
    .replace(/\s+/g, " ")
    .trim();
  const cleaned = firstLine.replace(/^(build|create|make|design|generate)\s+(me\s+)?(a|an|the)?\s*/i, "").trim();
  const title = (cleaned || firstLine || "Untitled website").slice(0, 60).trim();
  if (!title) return "Untitled website";
  return title.charAt(0).toUpperCase() + title.slice(1);
}
