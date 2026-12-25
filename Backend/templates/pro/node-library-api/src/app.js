import express from "express";
import {
  activeLoansFor,
  allLoans,
  borrowBook,
  ensureMember,
  getMember,
  listBooks,
  returnLoan,
} from "./store.js";

export function createApp() {
  const app = express();
  app.use(express.json({ limit: "10kb" }));
  const loanDays = Number(process.env.LOAN_DAYS) || 14;

  app.get("/health", (req, res) => {
    res.json({ ok: true, service: "granthalaya-library-api" });
  });

  app.get("/api/books", (req, res) => {
    const books = listBooks(req.query.q);
    res.json({ books, count: books.length });
  });

  app.get("/api/loans", (req, res) => {
    res.json({ loans: allLoans() });
  });

  app.get("/api/members/:id", (req, res) => {
    const member = getMember(req.params.id);
    if (!member) return res.status(404).json({ error: "Member not found" });
    res.json({ ...member, activeLoans: activeLoansFor(member.id) });
  });

  app.post("/api/members", (req, res) => {
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    if (name.length < 2 || name.length > 60) {
      return res.status(400).json({ error: "name must be 2-60 characters" });
    }
    res.status(201).json(ensureMember(name));
  });

  app.post("/api/loans", (req, res) => {
    const bookId = typeof req.body?.bookId === "string" ? req.body.bookId : "";
    const memberId = typeof req.body?.memberId === "string" ? req.body.memberId : "";
    if (!bookId || !memberId) {
      return res.status(400).json({ error: "bookId and memberId are required" });
    }
    const result = borrowBook({ bookId, memberId, days: loanDays });
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.status(201).json(result.loan);
  });

  app.post("/api/loans/:id/return", (req, res) => {
    const loan = returnLoan(req.params.id);
    if (!loan) return res.status(404).json({ error: "Loan not found" });
    res.json({ returned: loan });
  });

  app.use((req, res) => {
    res.status(404).json({ error: "Route not found" });
  });

  return app;
}
