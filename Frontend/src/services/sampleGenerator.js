import { ServiceError } from "./errors.js";

const MAX_PROMPT_CHARS = 2000;

const STYLE_TOKENS = {
  none: {},
  dark: {
    bg: "#0b1020",
    surface: "#141c30",
    ink: "#e8edf5",
    muted: "#9aa5b8",
    brand: "#3b82f6",
    brandInk: "#ffffff",
    accent: "#22d3ee",
    accentInk: "#0b1020",
    line: "rgba(232,237,245,0.12)",
    field: "#1e2a47",
  },
  minimal: {
    bg: "#fafafa",
    surface: "#ffffff",
    ink: "#171717",
    muted: "#666666",
    brand: "#171717",
    brandInk: "#ffffff",
    accent: "#171717",
    accentInk: "#ffffff",
    line: "rgba(23,23,23,0.12)",
    field: "#f5f5f5",
  },
  bold: {
    bg: "#ffffff",
    surface: "#ffffff",
    ink: "#111827",
    muted: "#6b7280",
    brand: "#b91c1c",
    brandInk: "#ffffff",
    accent: "#f59e0b",
    accentInk: "#111827",
    line: "rgba(17,24,39,0.12)",
    field: "#f9fafb",
  },
  playful: {
    bg: "#fef3f7",
    surface: "#ffffff",
    ink: "#4c0519",
    muted: "#9d314f",
    brand: "#be185d",
    brandInk: "#ffffff",
    accent: "#fbbf24",
    accentInk: "#4c0519",
    line: "rgba(76,5,25,0.14)",
    field: "#fce7f3",
    radius: "28px",
  },
  editorial: {
    bg: "#ffffff",
    surface: "#ffffff",
    ink: "#111827",
    muted: "#6b7280",
    brand: "#111827",
    brandInk: "#ffffff",
    accent: "#b45309",
    accentInk: "#ffffff",
    line: "rgba(17,24,39,0.10)",
    field: "#f9fafb",
    font: '"Georgia","Times New Roman",serif',
  },
};

function mergeTokens(base, overrides) {
  const tokens = { ...base };
  for (const [key, value] of Object.entries(overrides || {})) {
    if (value !== undefined) tokens[key] = value;
  }
  return tokens;
}

const TEMPLATES = [
  {
    id: "coffee",
    match: [/coffee|caf[eé]|bakery|restaurant|food|\bmenu\b|diner|pizza|kitchen|roast|barista|brewery|\bpub\b|bistro/i],
    name: "Brewhaus Coffee",
    kind: "Neighbourhood coffee roastery",
    sub: "Freshly roasted, every morning. Espresso, pour-over and seasonal pastries on a quiet street corner.",
    palette: {
      bg: "#fdf7f0", surface: "#ffffff", ink: "#3e2a1d", muted: "#7a6354", brand: "#7a3e1d", brandInk: "#fff7ee",
      accent: "#e8a33d", accentInk: "#3e2a1d", line: "rgba(62,42,29,0.14)", field: "#fff9ef", radius: "16px",
      font: '"Georgia","Times New Roman",serif', fontBody: 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif',
    },
    cards: [
      { title: "House espresso", body: "Seasonal blend, milk or black, served hot or iced.", price: "$4.50" },
      { title: "Pour-over", body: "Single-origin filter coffee brewed to order.", price: "$5.00" },
      { title: "Cinnamon bun", body: "Freshly baked in-house every morning.", price: "$5.50" },
    ],
    hours: ["Mon–Fri 7am–6pm", "Sat–Sun 8am–5pm"],
    body(name = this.name) {
      return `
<nav class="nav"><div class="container nav-inner"><a class="brand">${escapeHtml(name)}</a><button class="nav-toggle" aria-label="Open menu">&#9776;</button><div class="nav-links"><a href="#menu">Menu</a><a href="#hours">Hours</a><a href="#contact">Contact</a></div></div></nav>
<section class="section hero"><div class="container"><h1 data-edit="headline">${escapeHtml(name)}</h1><p class="lead">${this.sub}</p><a href="#contact" class="btn">Visit us</a></div></section>
<section id="menu" class="section"><div class="container"><h2>Menu</h2><div class="grid grid-3">${this.cards.map((c) => `<article class="card"><h3>${c.title}</h3><p class="muted">${c.body}</p><span class="price">${c.price}</span></article>`).join("")}</div></div></section>
<section id="hours" class="section"><div class="container"><h2>Opening hours</h2><p class="muted">${this.hours.join(" &bull; ")}</p></div></section>
<section id="contact" class="section"><div class="container"><h2>Contact</h2><form class="contact-form" id="contact-form"><div class="field"><label>Name</label><input type="text" required></div><div class="field"><label>Email</label><input type="email" required></div><div class="field"><label>Message</label><textarea required></textarea></div><button class="btn" type="submit">Send message</button></form></div></section>
<footer class="site-footer"><div class="container">${escapeHtml(name)} &middot; Built with Deploy.AI</div></footer>
<script>
(function(){
  const toggle = document.querySelector(".nav-toggle");
  const links = document.querySelector(".nav-links");
  if (toggle && links) toggle.addEventListener("click", () => { links.classList.toggle("open"); });
  const form = document.getElementById("contact-form");
  if (form) form.addEventListener("submit", (event) => {
    event.preventDefault();
    form.innerHTML = '<div class="card"><h3>Thanks!</h3><p class="muted">Your message has been sent. We will reply soon.</p></div>';
  });
})();
</script>`;
    },
  },
  {
    id: "wellness",
    match: [/yoga|\bspa\b|salon|barber|fitness|\bgym\b|wellness|meditation|pilates|massage|well-being|therapy|dance studio|fitness studio/i],
    name: "Sundial Yoga",
    kind: "Weekend yoga studio",
    sub: "Move gently. Breathe deeply. Classes for every body, every weekend.",
    palette: {
      bg: "#f4faf6", surface: "#ffffff", ink: "#2d4a3d", muted: "#5c7a6e", brand: "#1f6f43", brandInk: "#ffffff",
      accent: "#d9a441", accentInk: "#2d4a3d", line: "rgba(45,74,61,0.14)", field: "#eef6f0", radius: "20px",
      font: '"Georgia","Times New Roman",serif', fontBody: 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif',
    },
    classes: ["Sunrise flow &mdash; Sat 8am", "Restorative &mdash; Sat 11am", "Breath &amp; stillness &mdash; Sun 10am"],
    body(name = this.name) {
      return `
<nav class="nav"><div class="container nav-inner"><a class="brand">${escapeHtml(name)}</a><button class="nav-toggle" aria-label="Open menu">&#9776;</button><div class="nav-links"><a href="#classes">Classes</a><a href="#about">About</a><a href="#contact">Contact</a></div></div></nav>
<section class="section hero"><div class="container"><h1 data-edit="headline">${escapeHtml(name)}</h1><p class="lead">${this.sub}</p><a href="#classes" class="btn">View classes</a></div></section>
<section id="classes" class="section"><div class="container"><h2>Classes</h2><div class="grid grid-3">${this.classes.map((c) => `<article class="card"><h3>${c}</h3><p class="muted">All levels welcome. Mats provided.</p></article>`).join("")}</div></div></section>
<section id="about" class="section"><div class="container"><h2>About</h2><p>A calm, light-filled studio on a quiet corner. No experience required &mdash; just show up as you are.</p></div></section>
<section id="contact" class="section"><div class="container"><h2>Contact</h2><form class="contact-form" id="contact-form"><div class="field"><label>Name</label><input type="text" required></div><div class="field"><label>Email</label><input type="email" required></div><div class="field"><label>Which class interests you?</label><input type="text"></div><button class="btn" type="submit">Reserve a spot</button></form></div></section>
<footer class="site-footer"><div class="container">${escapeHtml(name)} &middot; Built with Deploy.AI</div></footer>
<script>
(function(){
  const toggle = document.querySelector(".nav-toggle");
  const links = document.querySelector(".nav-links");
  if (toggle && links) toggle.addEventListener("click", () => { links.classList.toggle("open"); });
  const form = document.getElementById("contact-form");
  if (form) form.addEventListener("submit", (event) => {
    event.preventDefault();
    form.innerHTML = '<div class="card"><h3>Reserved!</h3><p class="muted">We will confirm your spot shortly.</p></div>';
  });
})();
</script>`;
    },
  },
  {
    id: "portfolio",
    match: [/portfolio|photograph|designer|artist|illustrat|developer|freelanc|resume|\bcv\b|creative|design studio/i],
    name: "Meridian Studio",
    kind: "Independent designer portfolio",
    sub: "Selected work for curious brands and thoughtful people.",
    palette: {
      bg: "#ffffff", surface: "#ffffff", ink: "#111827", muted: "#6b7280", brand: "#111827", brandInk: "#ffffff",
      accent: "#b45309", accentInk: "#ffffff", line: "rgba(17,24,39,0.10)", field: "#f9fafb", radius: "10px",
      font: '"Georgia","Times New Roman",serif', fontBody: 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif',
    },
    works: ["Brand identity &mdash; Aether", "Editorial layout &mdash; Quarter journal", "Product site &mdash; Nova keyboard"],
    body(name = this.name) {
      return `
<nav class="nav"><div class="container nav-inner"><a class="brand">${escapeHtml(name)}</a><button class="nav-toggle" aria-label="Open menu">&#9776;</button><div class="nav-links"><a href="#work">Work</a><a href="#about">About</a><a href="#contact">Contact</a></div></div></nav>
<section class="section hero"><div class="container"><h1 data-edit="headline">${escapeHtml(name)}</h1><p class="lead">${this.sub}</p><a href="#work" class="btn">View work</a></div></section>
<section id="work" class="section"><div class="container"><h2>Work</h2><div class="grid grid-3">${this.works.map((w) => `<article class="card"><h3>${w}</h3><p class="muted">Typography, layout and art direction.</p></article>`).join("")}</div></div></section>
<section id="about" class="section"><div class="container"><h2>About</h2><p>Independent design practice focused on print, identity and slow digital experiences.</p></div></section>
<section id="contact" class="section"><div class="container"><h2>Contact</h2><form class="contact-form" id="contact-form"><div class="field"><label>Name</label><input type="text" required></div><div class="field"><label>Email</label><input type="email" required></div><div class="field"><label>Project details</label><textarea required></textarea></div><button class="btn" type="submit">Say hello</button></form></div></section>
<footer class="site-footer"><div class="container">${escapeHtml(name)} &middot; Built with Deploy.AI</div></footer>
<script>
(function(){
  const toggle = document.querySelector(".nav-toggle");
  const links = document.querySelector(".nav-links");
  if (toggle && links) toggle.addEventListener("click", () => { links.classList.toggle("open"); });
  const form = document.getElementById("contact-form");
  if (form) form.addEventListener("submit", (event) => {
    event.preventDefault();
    form.innerHTML = '<div class="card"><h3>Sent.</h3><p class="muted">Thanks for getting in touch.</p></div>';
  });
})();
</script>`;
    },
  },
  {
    id: "product",
    match: [/product|\blaunch\b|\bapps?\b|saas|keyboard|shop|store|ecommerce|e-commerce|gadget|device|\bgear\b|startup/i],
    name: "Nova Launch",
    kind: "Product launch page",
    sub: "Built for your everyday. The mechanical keyboard that feels like yours.",
    palette: {
      bg: "#ffffff", surface: "#ffffff", ink: "#111827", muted: "#6b7280", brand: "#2563eb", brandInk: "#ffffff",
      accent: "#f59e0b", accentInk: "#111827", line: "rgba(17,24,39,0.12)", field: "#f9fafb", radius: "12px",
      font: 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif', fontBody: 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif',
    },
    features: ["CNC aluminium body", "Hot-swappable switches", "RGB backlighting", "Bluetooth & USB-C"],
    body(name = this.name) {
      return `
<nav class="nav"><div class="container nav-inner"><a class="brand">${escapeHtml(name)}</a><button class="nav-toggle" aria-label="Open menu">&#9776;</button><div class="nav-links"><a href="#features">Features</a><a href="#preorder">Pre-order</a><a href="#contact">Contact</a></div></div></nav>
<section class="section hero"><div class="container"><h1 data-edit="headline">${escapeHtml(name)}</h1><p class="lead">${this.sub}</p><a href="#preorder" class="btn">Pre-order &rarr;</a></div></section>
<section id="features" class="section"><div class="container"><h2>Features</h2><div class="grid grid-3">${this.features.map((f) => `<article class="card"><h3>${f}</h3><p class="muted">Thoughtfully engineered, built to last.</p></article>`).join("")}</div></div></section>
<section id="preorder" class="section"><div class="container"><h2>Pre-order</h2><p class="muted">Limited first batch. Ships in eight weeks.</p><form class="contact-form" id="contact-form"><div class="field"><label>Email</label><input type="email" required></div><button class="btn" type="submit">Notify me</button></form></div></section>
<section id="contact" class="section"><div class="container"><h2>Contact</h2><form class="contact-form" id="contact-form"><div class="field"><label>Name</label><input type="text" required></div><div class="field"><label>Message</label><textarea required></textarea></div><button class="btn" type="submit">Send</button></form></div></section>
<footer class="site-footer"><div class="container">${escapeHtml(name)} &middot; Built with Deploy.AI</div></footer>
<script>
(function(){
  const toggle = document.querySelector(".nav-toggle");
  const links = document.querySelector(".nav-links");
  if (toggle && links) toggle.addEventListener("click", () => { links.classList.toggle("open"); });
  const form = document.getElementById("contact-form");
  if (form) form.addEventListener("submit", (event) => {
    event.preventDefault();
    form.innerHTML = '<div class="card"><h3>Thanks!</h3><p class="muted">We will be in touch.</p></div>';
  });
})();
</script>`;
    },
  },
  {
    id: "event",
    match: [/event|conference|wedding|festival|meetup|workshop|party|summit|webinar|gathering/i],
    name: "Gather Event",
    kind: "Event page",
    sub: "Join us for an afternoon of conversation, music and good company.",
    palette: {
      bg: "#fefdf7", surface: "#ffffff", ink: "#45310a", muted: "#8a6d2e", brand: "#b45309", brandInk: "#fffbeb",
      accent: "#d97706", accentInk: "#ffffff", line: "rgba(69,49,10,0.14)", field: "#fff7e6", radius: "16px",
      font: '"Georgia","Times New Roman",serif', fontBody: 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif',
    },
    details: ["Saturday, 14 June 2026", "3:00 PM &ndash; 10:00 PM", "The Old Mill, Riverside"],
    body(name = this.name) {
      return `
<nav class="nav"><div class="container nav-inner"><a class="brand">${escapeHtml(name)}</a><button class="nav-toggle" aria-label="Open menu">&#9776;</button><div class="nav-links"><a href="#about">About</a><a href="#details">Details</a><a href="#rsvp">RSVP</a></div></div></nav>
<section class="section hero"><div class="container"><h1 data-edit="headline">${escapeHtml(name)}</h1><p class="lead">${this.sub}</p><a href="#rsvp" class="btn">RSVP</a></div></section>
<section id="about" class="section"><div class="container"><h2>About</h2><p>An afternoon gathering for friends old and new &mdash; music, food and conversation in good light.</p></div></section>
<section id="details" class="section"><div class="container"><h2>Event details</h2><ul class="muted">${this.details.map((d) => `<li>${d}</li>`).join("")}</ul></div></section>
<section id="rsvp" class="section"><div class="container"><h2>RSVP</h2><form class="contact-form" id="contact-form"><div class="field"><label>Name</label><input type="text" required></div><div class="field"><label>Guests</label><input type="number" min="1" max="6" value="1" required></div><button class="btn" type="submit">Confirm attendance</button></form></div></section>
<footer class="site-footer"><div class="container">${escapeHtml(name)} &middot; Built with Deploy.AI</div></footer>
<script>
(function(){
  const toggle = document.querySelector(".nav-toggle");
  const links = document.querySelector(".nav-links");
  if (toggle && links) toggle.addEventListener("click", () => { links.classList.toggle("open"); });
  const form = document.getElementById("contact-form");
  if (form) form.addEventListener("submit", (event) => {
    event.preventDefault();
    form.innerHTML = '<div class="card"><h3>Confirmed!</h3><p class="muted">See you there.</p></div>';
  });
})();
</script>`;
    },
  },
  {
    id: "business",
    match: [],
    name: "Meridian Studio",
    kind: "Business landing page",
    sub: "Clear work. Real results. A simple, effective presence for your business.",
    palette: {
      bg: "#ffffff", surface: "#ffffff", ink: "#111827", muted: "#6b7280", brand: "#10164f", brandInk: "#ffffff",
      accent: "#ffd23f", accentInk: "#10164f", line: "rgba(16,22,79,0.12)", field: "#f3f5fd", radius: "12px",
      font: 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif', fontBody: 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif',
    },
    services: ["Brand strategy", "Digital design", "Web development"],
    body(name = this.name) {
      return `
<nav class="nav"><div class="container nav-inner"><a class="brand">${escapeHtml(name)}</a><button class="nav-toggle" aria-label="Open menu">&#9776;</button><div class="nav-links"><a href="#services">Services</a><a href="#about">About</a><a href="#contact">Contact</a></div></div></nav>
<section class="section hero"><div class="container"><h1 data-edit="headline">${escapeHtml(name)}</h1><p class="lead">${this.sub}</p><a href="#contact" class="btn">Get in touch</a></div></section>
<section id="services" class="section"><div class="container"><h2>Services</h2><div class="grid grid-3">${this.services.map((s) => `<article class="card"><h3>${s}</h3><p class="muted">Practical design for serious brands.</p></article>`).join("")}</div></div></section>
<section id="about" class="section"><div class="container"><h2>About</h2><p>A small studio making clear, well-built websites and identities for people who care about craft.</p></div></section>
<section id="contact" class="section"><div class="container"><h2>Contact</h2><form class="contact-form" id="contact-form"><div class="field"><label>Name</label><input type="text" required></div><div class="field"><label>Email</label><input type="email" required></div><div class="field"><label>Message</label><textarea required></textarea></div><button class="btn" type="submit">Send message</button></form></div></section>
<footer class="site-footer"><div class="container">${escapeHtml(name)} &middot; Built with Deploy.AI</div></footer>
<script>
(function(){
  const toggle = document.querySelector(".nav-toggle");
  const links = document.querySelector(".nav-links");
  if (toggle && links) toggle.addEventListener("click", () => { links.classList.toggle("open"); });
  const form = document.getElementById("contact-form");
  if (form) form.addEventListener("submit", (event) => {
    event.preventDefault();
    form.innerHTML = '<div class="card"><h3>Sent.</h3><p class="muted">Thanks for getting in touch.</p></div>';
  });
})();
</script>`;
    },
  },
];

const BASE_CSS = `
* { box-sizing: border-box; }
html { scroll-behavior: smooth; }
html, body { margin: 0; padding: 0; }
body { font-family: var(--fontBody, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif); color: var(--ink); background: var(--bg); line-height: 1.6; -webkit-font-smoothing: antialiased; text-rendering: optimizeLegibility; }
a { color: var(--brand); text-decoration: none; }
img { max-width: 100%; display: block; }
h1, h2, h3 { font-family: var(--font, var(--fontBody)); margin: 0 0 1rem; line-height: 1.12; letter-spacing: -0.02em; }
h1 { font-size: clamp(2.1rem, 5vw, 3.25rem); }
h2 { font-size: clamp(1.4rem, 3vw, 1.9rem); margin-top: 2rem; }
h3 { font-size: 1.15rem; }
p { margin: 0 0 1rem; }
.muted { color: var(--muted); font-size: 0.95rem; }
.lead { font-size: 1.15rem; color: var(--muted); max-width: 42rem; margin-left: auto; margin-right: auto; }
.container { max-width: 860px; padding: 0 1.5rem; margin: 0 auto; }
.section { padding: 4.25rem 0; }
.hero { padding: 5rem 0 5rem; text-align: center; background: var(--surface); border-bottom: 1px solid var(--line); }
.hero .btn { margin-top: 0.5rem; }
.nav { position: sticky; top: 0; background: var(--surface); border-bottom: 1px solid var(--line); z-index: 10; }
.nav-inner { display: flex; align-items: center; justify-content: space-between; padding: 1rem 0; }
.brand { font-family: var(--font, var(--fontBody)); font-weight: 800; font-size: 1.25rem; letter-spacing: 0.01em; }
.nav-toggle { display: none; background: none; border: 1px solid var(--line); border-radius: 8px; padding: 0.4rem 0.6rem; color: var(--ink); cursor: pointer; font-size: 1.25rem; }
.nav-links { display: flex; align-items: center; gap: 1.6rem; list-style: none; margin: 0; padding: 0; font-size: 0.95rem; }
.nav-links a { color: var(--ink); opacity: 0.82; }
.nav-links a:hover { color: var(--brand); opacity: 1; }
@media (max-width: 640px) {
  .nav-toggle { display: block; }
  .nav-links { position: absolute; left: 0; right: 0; top: 100%; background: var(--surface); border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); flex-direction: column; align-items: stretch; gap: 0; padding: 0.75rem 1.5rem; display: none; }
  .nav-links.open { display: flex; }
  .nav-links a { display: block; padding: 0.6rem 0; border-bottom: 1px solid var(--line); }
  .nav-links a:last-child { border-bottom: none; }
  .section { padding: 3rem 0; }
  .hero { padding: 3.5rem 0 3.75rem; }
}
.btn { display: inline-flex; align-items: center; justify-content: center; gap: 0.5rem; background: var(--brand); color: var(--brandInk); border: none; padding: 0.8rem 1.5rem; border-radius: var(--radius, 12px); font-weight: 700; font-size: 0.95rem; cursor: pointer; transition: transform 150ms ease, filter 150ms ease, box-shadow 150ms ease; box-shadow: 0 8px 20px -10px rgba(0,0,0,0.45); }
.btn:hover { filter: brightness(1.06); transform: translateY(-1px); }
.btn:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.grid { display: grid; gap: 1.25rem; margin-top: 1.5rem; }
.grid-3 { grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); }
.card { border: 1px solid var(--line); border-radius: var(--radius, 16px); padding: 1.5rem; background: var(--surface); text-align: left; box-shadow: 0 10px 26px -20px rgba(0,0,0,0.35); transition: transform 160ms ease, box-shadow 160ms ease; }
.card:hover { transform: translateY(-2px); box-shadow: 0 16px 30px -20px rgba(0,0,0,0.45); }
.price { font-family: var(--font, var(--fontBody)); font-weight: 800; color: var(--accent); display: inline-block; margin-top: 0.35rem; }
.field { margin-bottom: 1rem; text-align: left; }
.field label { display: block; font-size: 0.85rem; font-weight: 700; margin-bottom: 0.35rem; color: var(--ink); }
.field input, .field textarea { width: 100%; padding: 0.65rem 0.8rem; border: 1px solid var(--line); border-radius: 10px; background: var(--field); color: var(--ink); font: inherit; }
.field textarea { min-height: 110px; resize: vertical; }
.contact-form { max-width: 520px; margin-left: auto; margin-right: auto; }
.field input:focus-visible, .field textarea:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.site-footer { margin-top: 3rem; padding: 2rem 0; border-top: 1px solid var(--line); color: var(--muted); font-size: 0.85rem; text-align: center; }
ul.muted { padding-left: 1.25rem; }
ul.muted li { margin-bottom: 0.4rem; }
`;

function cssVars(tokens) {
  return Object.entries(tokens).map(([key, value]) => `--${key}: ${value};`).join("\n");
}

function escapeHtml(text) {
  return String(text ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&#39;", "'": "&#39;" }[ch]));
}

function pickTemplate(prompt) {
  const lower = String(prompt || "").toLowerCase();
  for (const template of TEMPLATES) {
    if (template.match.some((regex) => regex.test(lower))) return template;
  }
  return TEMPLATES[TEMPLATES.length - 1];
}

function guessName(prompt, template) {
  const quoted = String(prompt || "").match(/(?:called|named|titled)\s+["“’]?([^”’",;.]{2,40})["”’]?/i);
  if (quoted) {
    const raw = quoted[1].trim().replace(/^(a|an|the)\s+/i, "");
    const cleaned = raw.replace(/\s+(with|in|at|for|that|which|where|who|featuring|offering|selling|showcasing)\b.*$/i, "").trim();
    return cleaned.length >= 2 ? cleaned : raw;
  }
  const capPhrase = String(prompt || "").match(/\b(?:for|of|to build|to design|a site for|page for)\s+((?:[A-Z][\w&'.-]*)(?:\s+(?:(?:and|of|the|&)\s+)?[A-Z][\w&'.-]*){0,3})/);
  if (capPhrase) {
    let name = capPhrase[1].trim().replace(/\s+(in|at|with|for|using)\b.*$/i, "");
    if (name.length >= 2) return name;
  }
  return template.name;
}

export function generateSite({ prompt, style }) {
  const clean = String(prompt || "").replace(/\r\n/g, "\n").trim();
  if (clean.length === 0) throw new ServiceError("Tell us what website you want to build.", { status: 400, code: "PROMPT_REQUIRED" });
  if (clean.length < 4) throw new ServiceError("Tell us a little more about the website you want (at least a few words).", { status: 400, code: "PROMPT_TOO_SHORT" });
  if (clean.length > MAX_PROMPT_CHARS) throw new ServiceError(`Your prompt is too long. Keep it under ${MAX_PROMPT_CHARS} characters.`, { status: 400, code: "PROMPT_TOO_LONG" });

  const template = pickTemplate(clean);
  const name = guessName(clean, template);
  const tokens = mergeTokens(template.palette, STYLE_TOKENS[style || "none"]);
  const radiusToken = tokens.radius || "12px";
  const cssWithRadius = BASE_CSS.replace(/border-radius: var\(--radius, 1[26]px\);/g, `border-radius: ${radiusToken};`);
  const cssVarsText = cssVars(tokens);
  const css = cssWithRadius.replace(":root {", `:root {\n${cssVarsText}`);
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(name)}</title>
<style>${css}</style>
</head>
<body>
${template.body(name)}
</body>
</html>`;
  return { code: html, title: name };
}

const HEADLINE_SELECTOR = /(<h1[^>]*data-edit="headline"[^>]*>)[^<]*(<\/h1>)/i;

function setHeadline(code, headline) {
  return code.replace(HEADLINE_SELECTOR, `$1${escapeHtml(headline)}$2`);
}

function appendOverrideCss(code, css) {
  const marker = /<style data-edit="overrides">([\s\S]*?)<\/style>/i;
  if (marker.test(code)) {
    return code.replace(marker, (_, existing) => `<style data-edit="overrides">${existing}\n${css}</style>`);
  }
  if (/<\/head>/i.test(code)) return code.replace(/<\/head>/i, `<style data-edit="overrides">${css}</style>\n</head>`);
  return `${code}\n<style data-edit="overrides">${css}</style>`;
}

function insertSection(code, id, html) {
  if (code.includes(`id="${id}"`)) return code;
  const contactRe = /<section[^>]*id="contact"[\s\S]*?<\/section>/i;
  if (contactRe.test(code)) return code.replace(contactRe, `${html}\n$&`);
  const footerRe = /<footer[\s\S]*?<\/footer>/i;
  if (footerRe.test(code)) return code.replace(footerRe, `${html}\n$&`);
  return code.replace(/<\/body>/i, `${html}\n</body>`);
}

const CONTACT_HTML = `<section id="contact" class="section"><div class="container"><h2>Contact</h2><form class="contact-form" id="contact-form"><div class="field"><label>Name</label><input type="text" required></div><div class="field"><label>Email</label><input type="email" required></div><div class="field"><label>Message</label><textarea required></textarea></div><button class="btn" type="submit">Send message</button></form></div></section>`;

const SECTION_BLUEPRINTS = [
  {
    id: "contact",
    title: "contact",
    match: /\bcontact\b|\bcontact form\b/i,
    html: () => CONTACT_HTML,
  },
  {
    id: "pricing",
    title: "pricing",
    match: /\bpricing\b|\bprices?\b|\bplans?\b/i,
    html: () => `<section id="pricing" class="section"><div class="container"><h2>Pricing</h2><p class="muted">Straightforward plans that grow with you. No hidden fees, cancel any time.</p><div class="grid grid-3"><article class="card"><h3>Starter</h3><p class="muted">Everything you need to get going.</p><span class="price">₹0</span></article><article class="card"><h3>Studio</h3><p class="muted">More room for growing teams and bigger ideas.</p><span class="price">₹999</span></article><article class="card"><h3>Scale</h3><p class="muted">Priority support and unlimited projects.</p><span class="price">₹2,499</span></article></div></div></section>`,
  },
  {
    id: "faq",
    title: "FAQ",
    match: /\bfaqs?\b|\bquestions?\b/i,
    html: () => `<section id="faq" class="section"><div class="container"><h2>Frequently asked questions</h2><div class="grid"><article class="card"><h3>How do I get started?</h3><p class="muted">Get in touch or book online — we usually reply within one working day.</p></article><article class="card"><h3>Do you offer custom work?</h3><p class="muted">Yes. Every project starts with a short conversation about what you need.</p></article><article class="card"><h3>What are your opening hours?</h3><p class="muted">We are open six days a week. Reach out any time and we will find a slot that works.</p></article></div></div></section>`,
  },
  {
    id: "testimonials",
    title: "testimonials",
    match: /\btestimonials?\b|\breviews?\b|\bkind words\b/i,
    html: () => `<section id="testimonials" class="section"><div class="container"><h2>What people say</h2><div class="grid grid-3"><article class="card"><p class="muted">“Warm, thoughtful and quick to reply. I would happily recommend them to anyone.”</p><h3>Priya S.</h3></article><article class="card"><p class="muted">“The whole experience felt effortless from the first message to the last detail.”</p><h3>Arjun M.</h3></article><article class="card"><p class="muted">“Exactly what we needed — friendly, reliable and beautifully done.”</p><h3>Neha K.</h3></article></div></div></section>`,
  },
  {
    id: "gallery",
    title: "gallery",
    match: /\bgallery\b|\bphotos?\b|\bportfolio\b/i,
    html: () => `<section id="gallery" class="section"><div class="container"><h2>Gallery</h2><div class="grid grid-3"><article class="card"><div style="height:140px;border-radius:10px;background:var(--field);border:1px solid var(--line);margin-bottom:1rem"></div><h3>Morning light</h3></article><article class="card"><div style="height:140px;border-radius:10px;background:var(--field);border:1px solid var(--line);margin-bottom:1rem"></div><h3>Studio details</h3></article><article class="card"><div style="height:140px;border-radius:10px;background:var(--field);border:1px solid var(--line);margin-bottom:1rem"></div><h3>On location</h3></article></div></div></section>`,
  },
  {
    id: "about",
    title: "about",
    match: /\babout\b|\bstory\b|\bour mission\b/i,
    html: () => `<section id="about" class="section"><div class="container"><h2>About us</h2><p>A small, independent team focused on craft, care and doing the simple things well. We started with one idea and a lot of coffee, and we still believe great work comes from listening first.</p><p class="muted">Come say hello — we would love to meet you.</p></div></section>`,
  },
  {
    id: "services",
    title: "services",
    match: /\bservices?\b|\bwhat we do\b/i,
    html: () => `<section id="services" class="section"><div class="container"><h2>Services</h2><div class="grid grid-3"><article class="card"><h3>Consultation</h3><p class="muted">A focused conversation to understand what you need.</p></article><article class="card"><h3>Design</h3><p class="muted">Thoughtful details that make the experience feel effortless.</p></article><article class="card"><h3>Delivery</h3><p class="muted">Careful, reliable work finished on time and ready to use.</p></article></div></div></section>`,
  },
  {
    id: "features",
    title: "features",
    match: /\bfeatures?\b|\bbenefits?\b/i,
    html: () => `<section id="features" class="section"><div class="container"><h2>Features</h2><div class="grid grid-3"><article class="card"><h3>Made to last</h3><p class="muted">Built with quality materials and attention to every detail.</p></article><article class="card"><h3>Easy to use</h3><p class="muted">Simple by design, so you can get going straight away.</p></article><article class="card"><h3>Friendly support</h3><p class="muted">Real people, ready to help whenever you need a hand.</p></article></div></div></section>`,
  },
  {
    id: "team",
    title: "team",
    match: /\bteam\b|\bpeople\b|\bstaff\b/i,
    html: () => `<section id="team" class="section"><div class="container"><h2>Meet the team</h2><div class="grid grid-3"><article class="card"><h3>Aarav Sharma</h3><p class="muted">Founder &amp; lead</p></article><article class="card"><h3>Meera Iyer</h3><p class="muted">Design &amp; details</p></article><article class="card"><h3>Kabir Rao</h3><p class="muted">Customer care</p></article></div></div></section>`,
  },
  {
    id: "hours",
    title: "opening hours",
    match: /\bhours\b|\bopening hours\b|\btimings?\b/i,
    html: () => `<section id="hours" class="section"><div class="container"><h2>Opening hours</h2><ul class="muted"><li>Monday – Friday: 9:00 am – 6:00 pm</li><li>Saturday: 10:00 am – 4:00 pm</li><li>Sunday: Closed</li></ul></div></section>`,
  },
];

export function applyEdit(code, prompt) {
  const lower = String(prompt || "").trim();
  if (!lower) return null;

  let changed = false;
  let message = "";
  let next = code;
  const addMessage = (text) => {
    if (!text) return;
    message = message ? `${message} ${text}` : text;
  };
  const markChanged = (text) => {
    changed = true;
    addMessage(text);
  };

  const themeMap = [
    [/\bdark\b|\bnight\b/, { bg: "#0b1020", surface: "#141c30", ink: "#e8edf5", muted: "#9aa5b8", brand: "#3b82f6", brandInk: "#ffffff", accent: "#22d3ee", accentInk: "#0b1020", line: "rgba(232,237,245,0.14)", field: "#1e2a47" }],
    [/navy\s*(and|&)\s*yellow|yellow\s*(and|&)\s*navy/, { bg: "#f3f5fd", surface: "#ffffff", ink: "#10164f", muted: "#55607f", brand: "#10164f", brandInk: "#ffffff", accent: "#ffd23f", accentInk: "#10164f", line: "rgba(16,22,79,0.12)", field: "#f3f5fd" }],
    [/\bgreen\b/, { bg: "#f4faf6", surface: "#ffffff", ink: "#2d4a3d", muted: "#5c7a6e", brand: "#1f6f43", brandInk: "#ffffff", accent: "#d9a441", accentInk: "#2d4a3d", line: "rgba(45,74,61,0.14)", field: "#eef6f0" }],
    [/\bblue\b/, { bg: "#f3f5fd", surface: "#ffffff", ink: "#1e3a8a", muted: "#5b72b3", brand: "#2563eb", brandInk: "#ffffff", accent: "#f59e0b", accentInk: "#1e3a8a", line: "rgba(30,58,138,0.12)", field: "#eef3fb" }],
    [/\bpurple\b|\bviolet\b/, { bg: "#faf5ff", surface: "#ffffff", ink: "#4c1d95", muted: "#7e57c2", brand: "#6d28d9", brandInk: "#ffffff", accent: "#fbbf24", accentInk: "#4c1d95", line: "rgba(76,29,149,0.14)", field: "#f3e8ff" }],
    [/\bred\b|\bmaroon\b/, { bg: "#fffafa", surface: "#ffffff", ink: "#7f1d1d", muted: "#993232", brand: "#b91c1c", brandInk: "#ffffff", accent: "#fbbf24", accentInk: "#7f1d1d", line: "rgba(127,29,29,0.14)", field: "#fef3f2" }],
    [/\borange\b|\bamber\b/, { bg: "#fff4ea", surface: "#ffffff", ink: "#7c2d12", muted: "#c2410c", brand: "#c2410c", brandInk: "#ffffff", accent: "#fbbf24", accentInk: "#7c2d12", line: "rgba(124,45,18,0.14)", field: "#fff7ec" }],
    [/\bpink\b|\brose\b/, { bg: "#fdf2f8", surface: "#ffffff", ink: "#9d174d", muted: "#be185d", brand: "#be185d", brandInk: "#ffffff", accent: "#fbbf24", accentInk: "#9d174d", line: "rgba(190,24,93,0.14)", field: "#fce7f3" }],
    [/\bteal\b|\bcyan\b/, { bg: "#f0fdfa", surface: "#ffffff", ink: "#134e4a", muted: "#2d8a80", brand: "#0f766e", brandInk: "#ffffff", accent: "#fbbf24", accentInk: "#134e4a", line: "rgba(15,118,110,0.14)", field: "#ccfbf1" }],
    [/\bminimal\b|\bclean\b|\blight theme\b|\bmonochrome\b/, { bg: "#fafafa", surface: "#ffffff", ink: "#171717", muted: "#666666", brand: "#171717", brandInk: "#ffffff", accent: "#171717", accentInk: "#ffffff", line: "rgba(23,23,23,0.12)", field: "#f5f5f5" }],
  ];
  for (const [regex, overrides] of themeMap) {
    if (regex.test(lower)) {
      let styled = next;
      for (const [key, value] of Object.entries(overrides)) {
        styled = styled.replace(new RegExp(`(--${key}\\s*:\\s*)[^;]*(;)`, "ig"), `$1${value}$2`);
      }
      const declarations = Object.entries(overrides).map(([key, value]) => `--${key}:${value};`).join("");
      styled = appendOverrideCss(styled, `:root{${declarations}}`);
      if (styled !== next) {
        next = styled;
        markChanged("Changed the colour scheme.");
      }
      break;
    }
  }

  const renameMatch =
    lower.match(/(?:rename|change)\s+(?:the\s+)?(?:brand|site|business|company|name)(?:\s+name)?\s+(?:to|as)\s+["“']?(.+?)["”']?\s*$/i) ||
    lower.match(/call\s+(?:it|the site|the business)\s+["“'](.+?)["”']/i);
  if (renameMatch && !/headline|title|heading/i.test(renameMatch[0])) {
    const name = renameMatch[1].trim().replace(/[.!?]+$/, "").slice(0, 80);
    if (name) {
      let updated = next.replace(/(<a[^>]*class="brand"[^>]*>)[^<]*(<\/a>)/i, (_, open, close) => `${open}${escapeHtml(name)}${close}`);
      updated = updated.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(name)}</title>`);
      updated = updated.replace(/(<footer[^>]*>[\s\S]*?<div[^>]*>)[^<]*?(\s*(?:&middot;|·))/i, (_, open, sep) => `${open}${escapeHtml(name)}${sep}`);
      if (updated !== next) {
        next = updated;
        markChanged(`Renamed the site to ${name}.`);
      }
    }
  }

  const quotedHeadline =
    lower.match(/(?:change|update|make|set)\s+(?:the\s+)?(?:hero\s+)?(?:headline|title|heading)\s+(?:to|say|reads?)\s+["“'](.+?)["”']\s*$/i) ||
    lower.match(/(?:headline|title|heading)\s+(?:to|say|reads?)\s+["“'](.+?)["”']\s*$/i);
  const looseHeadline = lower.match(/(?:change|update|make|set)\s+(?:the\s+)?(?:hero\s+)?(?:headline|title|heading)\s+(?:to|say|reads?)\s+([^"“'].+?)\s*$/i);
  const headlineValue = (quotedHeadline || looseHeadline)?.[1]?.trim();
  if (headlineValue && !/shorter|longer/i.test(headlineValue)) {
    const current = (next.match(HEADLINE_SELECTOR) || [])[0] || "";
    const currentText = current.match(/>([^<]*)</);
    const decodedCurrent = currentText ? currentText[1].replace(/&amp;/g, "&").trim() : "";
    if (decodedCurrent !== headlineValue) {
      next = setHeadline(next, headlineValue);
      markChanged("Updated the headline.");
    }
  } else if (/headline|title|heading/.test(lower) && /shorter/.test(lower)) {
    const current = (next.match(HEADLINE_SELECTOR) || [])[0];
    const currentText = current ? current.match(/>([^<]*)</) : null;
    if (currentText) {
      const words = currentText[1].trim().split(/\s+/);
      const shorter = words.slice(0, Math.max(1, Math.ceil(words.length / 2))).join(" ") + (words.length > 4 ? " &hellip;" : "");
      next = setHeadline(next, shorter);
      markChanged("Shortened the headline.");
    }
  }

  const buttonMatch =
    lower.match(/(?:change|update|set)\s+(?:the\s+)?(?:button|cta|call[- ]to[- ]action)(?:\s+(?:text|label|copy))?\s+(?:to|say)\s+["“'](.+?)["”']\s*$/i) ||
    lower.match(/(?:button|cta|call[- ]to[- ]action)(?:\s+(?:text|label|copy))?\s+(?:to|say)\s+["“'](.+?)["”']\s*$/i);
  if (buttonMatch) {
    const label = buttonMatch[1].trim().slice(0, 60);
    const buttonRe = /(<a[^>]*class="btn"[^>]*>)[^<]*(<\/a>)/i;
    if (label && buttonRe.test(next)) {
      next = next.replace(buttonRe, (_, open, close) => `${open}${escapeHtml(label)}${close}`);
      markChanged("Updated the button text.");
    }
  }

  if (/font|typeface|typography/.test(lower)) {
    const fontRules = [
      [/sans[- ]?serif/, 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif', "sans-serif"],
      [/\bserif\b/, '"Georgia","Times New Roman",serif', "serif"],
      [/monospace|\bmono\b/, 'ui-monospace,"Cascadia Code",Consolas,monospace', "monospace"],
    ];
    for (const [regex, value, label] of fontRules) {
      if (regex.test(lower)) {
        next = appendOverrideCss(next, `:root{--font:${value};--fontBody:${value};}body,h1,h2,h3,.brand,.price{font-family:${value};}`);
        markChanged(`Switched to a ${label} font.`);
        break;
      }
    }
  }

  if (/rounded|round corners|round the corners|softer corners/.test(lower) && !/square|sharp/.test(lower)) {
    next = appendOverrideCss(next, ".btn,.card,.field input,.field textarea,.nav-toggle{border-radius:22px;}");
    markChanged("Rounded the corners.");
  } else if (/(?:square|sharp)\s*(?:corners?|edges?|buttons?|cards?)|(?:corners?|edges?|buttons?|cards?)\s*(?:square|sharp)/.test(lower)) {
    next = appendOverrideCss(next, ".btn,.card,.field input,.field textarea,.nav-toggle{border-radius:0;}");
    markChanged("Squared off the corners.");
  }

  const wantsAdd = /\b(add|include|insert|create|put|with)\b/i.test(lower);
  if (wantsAdd) {
    for (const blueprint of SECTION_BLUEPRINTS) {
      if (!blueprint.match.test(lower)) continue;
      if (next.includes(`id="${blueprint.id}"`)) {
        addMessage(`The page already has a ${blueprint.title} section.`);
        continue;
      }
      const html = blueprint.html();
      if (blueprint.id === "contact") {
        next = insertSection(next, "contact", html);
      } else {
        next = insertSection(next, blueprint.id, html);
      }
      markChanged(`Added a ${blueprint.title} section.`);
    }
    if (/\bfooter\b/i.test(lower) && !/<footer/i.test(next)) {
      next = next.replace(/<\/body>/i, `<footer class="site-footer"><div class="container">&copy; ${new Date().getFullYear()} · Built with Deploy.AI</div></footer>\n</body>`);
      markChanged("Added a footer.");
    }
  }

  if (!changed) return null;
  return { code: next, message: message || "Applied your change.", changed: true };
}

const SAMPLE_LIBRARY = [
  {
    id: "brewhaus-coffee",
    prompt: "A landing page for Brewhaus Coffee, a neighbourhood coffee roastery with the menu, opening hours and a contact form",
    description: "Warm neighbourhood coffee roastery with menu cards, opening hours and a contact form.",
    tags: ["Food & drink", "Menu", "Contact form"],
    accent: "#7a3e1d",
  },
  {
    id: "petal-and-stem",
    prompt: "A florist studio one-pager with bouquet cards, a three-step process and a validated order form",
    description: "Florist studio one-pager with bouquet cards, a three-step process and a validated order form.",
    tags: ["Flower shop", "Order form", "Local business"],
    accent: "#c2597a",
  },
  {
    id: "nightshift-barber",
    prompt: "A late-night barbershop site with a price list, crew cards and a chair booking form",
    description: "Late-night barbershop site with a price list, crew cards and a chair booking form.",
    tags: ["Barber", "Dark", "Booking"],
    accent: "#e0a33e",
  },
  {
    id: "trailmark-outdoors",
    prompt: "A trekking gear shop landing page with product cards, a cycling review slider and newsletter signup",
    description: "Trekking gear shop landing page with product cards, a cycling review slider and newsletter signup.",
    tags: ["Outdoors", "Ecommerce", "Products", "Carousel"],
    accent: "#e0662a",
  },
  {
    id: "lumen-studio",
    prompt: "A portfolio for Lumen Studio, an independent designer, with selected work and a contact form",
    description: "Photographer portfolio with a filterable grid, accessible lightbox dialog and session packages.",
    tags: ["Portfolio", "Photography", "Gallery", "Lightbox"],
    accent: "#3d5afe",
  },
  {
    id: "adas-kitchen",
    prompt: "A home-style cloud kitchen with a day-by-day menu switcher, tiffin packs and a live order form total",
    description: "Home-style cloud kitchen with a day-by-day menu switcher, tiffin packs and a live order form total.",
    tags: ["Restaurant", "Menu", "Order form", "Tiffin"],
    accent: "#c53030",
  },
  {
    id: "saffron-thread",
    prompt: "A handloom saree store editorial page with collections, buying notes and store hours",
    description: "Handloom saree store editorial page with collections, buying notes and store hours.",
    tags: ["Retail", "Handloom", "Editorial", "Heritage"],
    accent: "#6e1b2c",
  },
  {
    id: "node-and-quill",
    prompt: "An independent bookshop site with staff picks, a filterable events list and an RSVP form",
    description: "Independent bookshop site with staff picks, a filterable events list and an RSVP form.",
    tags: ["Bookshop", "Events", "Community", "RSVP"],
    accent: "#0f4c50",
  },
  {
    id: "paws-and-patrol",
    prompt: "A pet rescue landing page with an adoptable animals grid, filter pills and adoption steps",
    description: "Pet rescue landing page with an adoptable animals grid, filter pills and adoption steps.",
    tags: ["Nonprofit", "Animal rescue", "Adoption", "Filters"],
    accent: "#2563eb",
  },
  {
    id: "sundial-yoga",
    prompt: "A one-page site for Sundial Yoga, a weekend yoga studio with a class schedule and pricing",
    description: "Calm yoga studio page with a class schedule, studio story and booking form.",
    tags: ["Wellness", "Classes", "Booking"],
    accent: "#1f6f43",
  },
  {
    id: "voltcharge",
    prompt: "An EV charging network landing page with live station list and an interactive savings calculator",
    description: "An EV charging network landing page with live station list and an interactive savings calculator.",
    tags: ["EV", "Calculator", "Dashboard", "Energy"],
    accent: "#c6ff3d",
  },
  {
    id: "ravi-and-co",
    prompt: "A boutique law chamber site with expandable practice areas, team profiles and a consultation form",
    description: "Boutique law chamber site with expandable practice areas, team profiles and a consultation form.",
    tags: ["Legal", "Professional services", "Accordion", "Consultation"],
    accent: "#b68a3c",
  },
];

export function listSampleTemplates() {
  return SAMPLE_LIBRARY.map((item) => {
    const { code, title } = generateSite({ prompt: item.prompt });
    return {
      id: item.id,
      title,
      description: item.description,
      tier: "free",
      kind: "single-page",
      stack: "HTML",
      tags: item.tags,
      accent: item.accent,
      locked: false,
      available: true,
      fileCount: 1,
      prompt: item.prompt,
      code,
      entry: "index.html",
      files: [{ path: "index.html", language: "html", size: code.length, content: code }],
    };
  });
}

export function getSampleTemplate(id) {
  const template = listSampleTemplates().find((entry) => entry.id === id);
  if (!template) throw new ServiceError("Sample not found.", { status: 404, code: "NOT_FOUND" });
  return { template };
}
