export const CATEGORIES = ["food", "transport", "rent", "utilities", "health", "fun", "other"];

let nextId = 5;
const expenses = [
  { id: 1, title: "Filter coffee beans", amount: 480, category: "food", date: "2026-12-02" },
  { id: 2, title: "Metro card top-up", amount: 500, category: "transport", date: "2026-12-03" },
  { id: 3, title: "Electricity bill", amount: 1840, category: "utilities", date: "2026-12-08" },
  { id: 4, title: "Dinner with parents", amount: 1450, category: "food", date: "2026-12-13" },
];

export function listExpenses({ month, category } = {}) {
  return expenses
    .filter((expense) => !month || expense.date.startsWith(month))
    .filter((expense) => !category || expense.category === category)
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
}

export function addExpense({ title, amount, category, date }) {
  const expense = { id: nextId++, title, amount, category, date };
  expenses.push(expense);
  return expense;
}

export function removeExpense(id) {
  const index = expenses.findIndex((expense) => expense.id === id);
  if (index === -1) return false;
  expenses.splice(index, 1);
  return true;
}

export function summarize(month) {
  const scoped = listExpenses({ month });
  const byCategory = {};
  let total = 0;
  for (const expense of scoped) {
    total += expense.amount;
    byCategory[expense.category] = (byCategory[expense.category] || 0) + expense.amount;
  }
  return {
    month: month || "all",
    total,
    count: scoped.length,
    byCategory: Object.fromEntries(Object.entries(byCategory).sort((a, b) => b[1] - a[1])),
  };
}
