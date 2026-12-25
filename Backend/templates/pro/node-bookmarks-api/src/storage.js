import fs from "node:fs";
import path from "node:path";

const DATA_FILE = process.env.DATA_FILE || path.join(process.cwd(), "data", "bookmarks.json");

const seed = [
  { id: "bm_1", title: "MDN Web Docs", url: "https://developer.mozilla.org", tags: ["reference", "web"], createdAt: "2026-12-18T09:00:00.000Z" },
  { id: "bm_2", title: "Bengaluru bus routes (Vayu)", url: "https://vayu.example/routes", tags: ["city", "travel"], createdAt: "2026-12-19T12:30:00.000Z" },
  { id: "bm_3", title: "The Ghats trail wiki", url: "https://trailwiki.example/ghats", tags: ["outdoors", "travel"], createdAt: "2026-12-21T06:45:00.000Z" },
];

let bookmarks = load();

function load() {
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
  } catch {
    return structuredClone(seed);
  }
}

function save() {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(bookmarks, null, 2));
}

export function allTags() {
  return [...new Set(bookmarks.flatMap((bookmark) => bookmark.tags))].sort();
}

export function listBookmarks({ tag, q } = {}) {
  let result = bookmarks;
  if (tag) result = result.filter((bookmark) => bookmark.tags.includes(tag.toLowerCase()));
  if (q) {
    const needle = q.toLowerCase();
    result = result.filter(
      (bookmark) => bookmark.title.toLowerCase().includes(needle) || bookmark.url.toLowerCase().includes(needle),
    );
  }
  return result;
}

export function addBookmark({ title, url, tags }) {
  const bookmark = {
    id: `bm_${Date.now().toString(36)}`,
    title,
    url,
    tags,
    createdAt: new Date().toISOString(),
  };
  bookmarks.push(bookmark);
  save();
  return bookmark;
}

export function removeBookmark(id) {
  const before = bookmarks.length;
  bookmarks = bookmarks.filter((bookmark) => bookmark.id !== id);
  if (bookmarks.length === before) return false;
  save();
  return true;
}
