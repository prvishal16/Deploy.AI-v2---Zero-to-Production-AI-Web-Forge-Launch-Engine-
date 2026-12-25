let nextId = 4;

const tasks = [
  { id: 1, title: "Buy filter coffee", done: false, priority: "medium", createdAt: "2026-12-20T08:15:00.000Z" },
  { id: 2, title: "Renew library card", done: true, priority: "low", createdAt: "2026-12-21T10:30:00.000Z" },
  { id: 3, title: "Send rent receipt to accountant", done: false, priority: "high", createdAt: "2026-12-22T17:05:00.000Z" },
];

export function listTasks({ status, q } = {}) {
  let result = tasks;
  if (status === "open") result = result.filter((task) => !task.done);
  if (status === "done") result = result.filter((task) => task.done);
  if (q) {
    const needle = q.toLowerCase();
    result = result.filter((task) => task.title.toLowerCase().includes(needle));
  }
  return [...result].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function findTask(id) {
  return tasks.find((task) => task.id === id) || null;
}

export function createTask({ title, priority }) {
  const task = {
    id: nextId++,
    title,
    done: false,
    priority,
    createdAt: new Date().toISOString(),
  };
  tasks.push(task);
  return task;
}

export function updateTask(id, patch) {
  const task = findTask(id);
  if (!task) return null;
  Object.assign(task, patch);
  return task;
}

export function deleteTask(id) {
  const index = tasks.findIndex((task) => task.id === id);
  if (index === -1) return false;
  tasks.splice(index, 1);
  return true;
}
