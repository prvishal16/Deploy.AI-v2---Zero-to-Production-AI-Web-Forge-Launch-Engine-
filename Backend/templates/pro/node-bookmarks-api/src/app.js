import express from "express";
import { addBookmark, allTags, listBookmarks, removeBookmark } from "./storage.js";

function isValidHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function createApp() {
  const app = express();
  app.use(express.json({ limit: "10kb" }));

  app.get("/health", (req, res) => {
    res.json({ ok: true, service: "stacks-bookmarks-api" });
  });

  app.get("/api/bookmarks", (req, res) => {
    const bookmarks = listBookmarks({ tag: req.query.tag, q: req.query.q });
    res.json({ bookmarks, count: bookmarks.length });
  });

  app.get("/api/tags", (req, res) => {
    res.json({ tags: allTags() });
  });

  app.post("/api/bookmarks", (req, res) => {
    const title = typeof req.body?.title === "string" ? req.body.title.trim() : "";
    const url = typeof req.body?.url === "string" ? req.body.url.trim() : "";
    const rawTags = Array.isArray(req.body?.tags) ? req.body.tags : [];

    if (title.length < 2 || title.length > 120) {
      return res.status(400).json({ error: "title must be 2-120 characters" });
    }
    if (!isValidHttpUrl(url)) {
      return res.status(400).json({ error: "url must start with http:// or https://" });
    }
    const tags = [...new Set(rawTags.map((tag) => String(tag).trim().toLowerCase()).filter((tag) => tag.length > 0 && tag.length <= 24))];
    if (tags.length > 6) {
      return res.status(400).json({ error: "Use at most 6 tags" });
    }
    res.status(201).json(addBookmark({ title, url, tags }));
  });

  app.delete("/api/bookmarks/:id", (req, res) => {
    if (!removeBookmark(req.params.id)) {
      return res.status(404).json({ error: "Bookmark not found" });
    }
    res.status(204).end();
  });

  app.use((req, res) => {
    res.status(404).json({ error: "Route not found" });
  });

  return app;
}
