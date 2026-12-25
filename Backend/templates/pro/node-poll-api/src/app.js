import express from "express";
import { createPoll, getPoll, listPolls, setPollOpen, vote } from "./store.js";

export function createApp() {
  const app = express();
  app.use(express.json({ limit: "10kb" }));

  app.get("/health", (req, res) => {
    res.json({ ok: true, service: "chai-poll-api" });
  });

  app.get("/api/polls", (req, res) => {
    res.json({ polls: listPolls() });
  });

  app.get("/api/polls/:id", (req, res) => {
    const poll = getPoll(req.params.id);
    if (!poll) return res.status(404).json({ error: "Poll not found" });
    res.json(poll);
  });

  app.post("/api/polls", (req, res) => {
    const question = typeof req.body?.question === "string" ? req.body.question.trim() : "";
    const options = Array.isArray(req.body?.options)
      ? req.body.options.map((option) => String(option).trim()).filter(Boolean)
      : [];
    const endsOn = req.body?.endsOn ?? null;
    if (question.length < 5 || question.length > 140) {
      return res.status(400).json({ error: "question must be 5-140 characters" });
    }
    if (options.length < 2 || options.length > 10) {
      return res.status(400).json({ error: "options must contain 2 to 10 entries" });
    }
    if (new Set(options.map((option) => option.toLowerCase())).size !== options.length) {
      return res.status(400).json({ error: "options must be unique" });
    }
    if (endsOn !== null && !/^\d{4}-\d{2}-\d{2}$/.test(String(endsOn))) {
      return res.status(400).json({ error: "endsOn must be YYYY-MM-DD or omitted" });
    }
    res.status(201).json(createPoll({ question, options: options.slice(0, 10), endsOn }));
  });

  app.post("/api/polls/:id/votes", (req, res) => {
    const optionId = typeof req.body?.optionId === "string" ? req.body.optionId : "";
    const voter = typeof req.body?.voterId === "string" ? req.body.voterId.trim() : "";
    if (!optionId) return res.status(400).json({ error: "optionId is required" });
    if (voter.length < 3 || voter.length > 60) {
      return res.status(400).json({ error: "voterId must be 3-60 characters" });
    }
    const result = vote(req.params.id, optionId, voter);
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.status(201).json(result.poll);
  });

  app.post("/api/polls/:id/close", (req, res) => {
    const poll = setPollOpen(req.params.id, false);
    if (!poll) return res.status(404).json({ error: "Poll not found" });
    res.json(poll);
  });

  app.use((req, res) => {
    res.status(404).json({ error: "Route not found" });
  });

  return app;
}
