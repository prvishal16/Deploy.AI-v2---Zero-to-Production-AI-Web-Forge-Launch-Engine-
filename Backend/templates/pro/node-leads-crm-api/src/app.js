import express from "express";
import { STAGES, addLead, addNote, findLead, funnelStats, listLeads, moveLead } from "./store.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function createApp() {
  const app = express();
  app.use(express.json({ limit: "10kb" }));

  app.get("/health", (req, res) => {
    res.json({ ok: true, service: "pipeline-leads-api" });
  });

  app.get("/api/leads", (req, res) => {
    const { stage, q } = req.query;
    if (stage && !STAGES.includes(stage)) {
      return res.status(400).json({ error: `stage must be one of ${STAGES.join(", ")}` });
    }
    const leads = listLeads({ stage, q });
    res.json({ leads, count: leads.length });
  });

  app.get("/api/stats", (req, res) => {
    res.json(funnelStats());
  });

  app.post("/api/leads", (req, res) => {
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const contact = typeof req.body?.contact === "string" ? req.body.contact.trim().toLowerCase() : "";
    const source = typeof req.body?.source === "string" && req.body.source.trim() ? req.body.source.trim().toLowerCase() : "other";
    const value = req.body?.value ?? 0;
    if (name.length < 2 || name.length > 80) return res.status(400).json({ error: "name must be 2-80 characters" });
    if (!EMAIL_PATTERN.test(contact)) return res.status(400).json({ error: "contact must be a valid email address" });
    if (!Number.isInteger(value) || value < 0 || value > 100_000_000) {
      return res.status(400).json({ error: "value must be a non-negative whole number of rupees" });
    }
    res.status(201).json(addLead({ name, contact, source, value }));
  });

  app.post("/api/leads/:id/stage", (req, res) => {
    const stage = req.body?.stage;
    if (!STAGES.includes(stage)) {
      return res.status(400).json({ error: `stage must be one of ${STAGES.join(", ")}` });
    }
    const lead = moveLead(Number(req.params.id), stage);
    if (!lead) return res.status(404).json({ error: "Lead not found" });
    res.json(lead);
  });

  app.post("/api/leads/:id/notes", (req, res) => {
    const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
    if (text.length < 2 || text.length > 400) {
      return res.status(400).json({ error: "text must be 2-400 characters" });
    }
    const lead = addNote(Number(req.params.id), text);
    if (!lead) return res.status(404).json({ error: "Lead not found" });
    res.status(201).json(lead);
  });

  app.get("/api/leads/:id", (req, res) => {
    const lead = findLead(Number(req.params.id));
    if (!lead) return res.status(404).json({ error: "Lead not found" });
    res.json(lead);
  });

  app.use((req, res) => {
    res.status(404).json({ error: "Route not found" });
  });

  return app;
}
