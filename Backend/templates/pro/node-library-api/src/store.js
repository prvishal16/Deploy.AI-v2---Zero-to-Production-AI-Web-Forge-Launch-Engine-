const books = [
  { id: "bk_1", title: "The Sea of Poppies", author: "Amitav Ghosh", copies: 3, isbn: "9780143066504" },
  { id: "bk_2", title: "Braiding Sweetgrass", author: "Robin Wall Kimmerer", copies: 2, isbn: "9781571313560" },
  { id: "bk_3", title: "Ghachar Ghochar", author: "Vivek Shanbhag", copies: 1, isbn: "9780143425462" },
  { id: "bk_4", title: "The Gita for Children", author: "Roopa Pai", copies: 2, isbn: "9789383331120" },
];

const members = new Map([
  ["mem_1", { id: "mem_1", name: "Meghna Rao" }],
  ["mem_2", { id: "mem_2", name: "Rohan Shetty" }],
]);

const loans = [];
let nextLoan = 1;

export function listBooks(q) {
  const needle = (q || "").toLowerCase();
  return books
    .filter((book) => !needle || `${book.title} ${book.author} ${book.isbn}`.toLowerCase().includes(needle))
    .map((book) => ({
      ...book,
      available: book.copies - loans.filter((loan) => loan.bookId === book.id).length,
    }));
}

export function ensureMember(name) {
  const existing = [...members.values()].find((member) => member.name.toLowerCase() === name.toLowerCase());
  if (existing) return existing;
  const member = { id: `mem_${members.size + 1}`, name };
  members.set(member.id, member);
  return member;
}

export function getMember(id) {
  return members.get(id) || null;
}

export function activeLoansFor(memberId) {
  return loans.filter((loan) => loan.memberId === memberId);
}

export function borrowBook({ bookId, memberId, days }) {
  const book = books.find((item) => item.id === bookId);
  const member = members.get(memberId);
  if (!book) return { status: 404, error: "Book not found" };
  if (!member) return { status: 404, error: "Member not found" };
  const active = activeLoansFor(memberId);
  if (active.length >= 3) return { status: 409, error: "Member already has 3 active loans" };
  const out = loans.filter((loan) => loan.bookId === bookId).length;
  if (out >= book.copies) return { status: 409, error: "No copies available right now" };
  if (active.some((loan) => loan.bookId === bookId)) {
    return { status: 409, error: "Member already has a copy of this book" };
  }
  const due = new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
  const loan = { id: `loan_${nextLoan++}`, bookId, memberId, borrowedOn: new Date().toISOString().slice(0, 10), dueOn: due };
  loans.push(loan);
  return { status: 201, loan: { ...loan, title: book.title, member: member.name } };
}

export function returnLoan(loanId) {
  const index = loans.findIndex((loan) => loan.id === loanId);
  if (index === -1) return null;
  return loans.splice(index, 1)[0];
}

export function allLoans() {
  return loans.map((loan) => ({
    ...loan,
    title: books.find((book) => book.id === loan.bookId)?.title || "Unknown",
  }));
}
