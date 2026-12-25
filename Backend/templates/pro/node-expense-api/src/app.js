import express from "express";
import { CATEGORIES, addExpense, listExpenses, removeExpense, summarize } from "./store.js";

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isValidDate(value) {
  if (!DATE_PATTERN.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

export function createApp() {
  const app = express();
  app.use(express.json({ limit: "10kb" }));
  const budget = Number(process.env.MONTHLY_BUDGET) || 25000;

  app.get("/health", (req, res) => {
    res.json({ ok: true, service: "khata-expense-api" });
  });

  app.get("/api/expenses", (req, res) => {
    const { month, category } = req.query;
    if (month && !MONTH_PATTERN.test(month)) {
      return res.status(400).json({ error: "month must look like 2026-12" });
    }
    if (category && !CATEGORIES.includes(category)) {
      return res.status(400).json({ error: `category must be one of ${CATEGORIES.join(", ")}` });
    }
    const expenses = listExpenses({ month, category });
    res.json({ expenses, count: expenses.length });
  });

  app.get("/api/summary", (req, res) => {
    const month = req.query.month || new Date().toISOString().slice(0, 7);
    if (!MONTH_PATTERN.test(month)) {
      return res.status(400).json({ error: "month must look like 2026-12" });
    }
    const summary = summarize(month);
    const remaining = budget - summary.total;
    res.json({
      ...summary,
      budget,
      remaining,
      overBudget: remaining < 0,
      percentUsed: Math.round((summary.total / budget) * 100),
    });
  });

  app.post("/api/expenses", (req, res) => {
    const title = typeof req.body?.title === "string" ? req.body.title.trim() : "";
    const amount = req.body?.amount;
    const category = req.body?.category;
    const date = req.body?.date;

    if (title.length < 2 || title.length > 80) {
      return res.status(400).json({ error: "title must be 2-80 characters" });
    }
    if (!Number.isInteger(amount) || amount <= 0 || amount > 10_000_000) {
      return res.status(400).json({ error: "amount must be a positive whole number of rupees" });
    }
    if (!CATEGORIES.includes(category)) {
      return res.status(400).json({ error: `category must be one of ${CATEGORIES.join(", ")}` });
    }
    if (!isValidDate(date)) {
      return res.status(400).json({ error: "date must be a real calendar date in YYYY-MM-DD form" });
    }
    res.status(201).json(addExpense({ title, amount, category, date }));
  });

  app.delete("/api/expenses/:id", (req, res) => {
    if (!removeExpense(Number(req.params.id))) {
      return res.status(404).json({ error: "Expense not found" });
    }
    res.status(204).end();
  });

  app.use((req, res) => {
    res.status(404).json({ error: "Route not found" });
  });

  return app;
}
