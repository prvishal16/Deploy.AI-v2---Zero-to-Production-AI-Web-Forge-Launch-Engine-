import express from "express";
import {
  createTask,
  deleteTask,
  findTask,
  listTasks,
  updateTask,
} from "./store.js";

const PRIORITIES = ["low", "medium", "high"];

export function createApp() {
  const app = express();
  app.use(express.json({ limit: "10kb" }));

  app.get("/health", (req, res) => {
    res.json({ ok: true, service: "trailmark-task-api" });
  });

  app.get("/api/tasks", (req, res) => {
    const { status, q } = req.query;
    if (status && !["open", "done", "all"].includes(status)) {
      return res.status(400).json({ error: "status must be open, done or all" });
    }
    res.json({ tasks: listTasks({ status, q }), count: listTasks({ status, q }).length });
  });

  app.get("/api/tasks/:id", (req, res) => {
    const task = findTask(Number(req.params.id));
    if (!task) return res.status(404).json({ error: "Task not found" });
    res.json(task);
  });

  app.post("/api/tasks", (req, res) => {
    const title = typeof req.body?.title === "string" ? req.body.title.trim() : "";
    const priority = req.body?.priority ?? "medium";
    if (title.length < 2 || title.length > 120) {
      return res.status(400).json({ error: "title must be 2-120 characters" });
    }
    if (!PRIORITIES.includes(priority)) {
      return res.status(400).json({ error: "priority must be low, medium or high" });
    }
    res.status(201).json(createTask({ title, priority }));
  });

  app.patch("/api/tasks/:id", (req, res) => {
    const id = Number(req.params.id);
    const existing = findTask(id);
    if (!existing) return res.status(404).json({ error: "Task not found" });

    const patch = {};
    if ("title" in req.body) {
      const title = typeof req.body.title === "string" ? req.body.title.trim() : "";
      if (title.length < 2 || title.length > 120) {
        return res.status(400).json({ error: "title must be 2-120 characters" });
      }
      patch.title = title;
    }
    if ("done" in req.body) {
      if (typeof req.body.done !== "boolean") {
        return res.status(400).json({ error: "done must be true or false" });
      }
      patch.done = req.body.done;
    }
    if ("priority" in req.body) {
      if (!PRIORITIES.includes(req.body.priority)) {
        return res.status(400).json({ error: "priority must be low, medium or high" });
      }
      patch.priority = req.body.priority;
    }
    if (Object.keys(patch).length === 0) {
      return res.status(400).json({ error: "Nothing to update" });
    }
    res.json(updateTask(id, patch));
  });

  app.delete("/api/tasks/:id", (req, res) => {
    if (!deleteTask(Number(req.params.id))) {
      return res.status(404).json({ error: "Task not found" });
    }
    res.status(204).end();
  });

  app.use((req, res) => {
    res.status(404).json({ error: "Route not found" });
  });

  return app;
}
