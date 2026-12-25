function splitLines(value) {
  return String(value ?? "")
    .replace(/\r\n/g, "\n")
    .split("\n");
}

export function diffLines(before, after) {
  const a = splitLines(before);
  const b = splitLines(after);

  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start += 1;

  let endA = a.length - 1;
  let endB = b.length - 1;
  while (endA >= start && endB >= start && a[endA] === b[endB]) {
    endA -= 1;
    endB -= 1;
  }

  const rows = [];
  for (let i = 0; i < start; i += 1) {
    rows.push({ type: "same", text: a[i], oldNo: i + 1, newNo: i + 1 });
  }
  for (let i = start; i <= endA; i += 1) {
    rows.push({ type: "removed", text: a[i], oldNo: i + 1, newNo: null });
  }
  for (let j = start; j <= endB; j += 1) {
    rows.push({ type: "added", text: b[j], oldNo: null, newNo: j + 1 });
  }
  for (let i = endA + 1, j = endB + 1; i < a.length; i += 1, j += 1) {
    rows.push({ type: "same", text: a[i], oldNo: i + 1, newNo: j + 1 });
  }
  return rows;
}

export function diffStats(rows) {
  let added = 0;
  let removed = 0;
  for (const row of rows) {
    if (row.type === "added") added += 1;
    else if (row.type === "removed") removed += 1;
  }
  return { added, removed };
}

export function compactDiff(rows, context = 3) {
  const compacted = [];
  let sameRun = 0;
  let sameStart = 0;

  const flushRun = () => {
    if (sameRun <= context * 2 + 1) {
      for (let i = sameStart; i < sameStart + sameRun; i += 1) compacted.push(rows[i]);
    } else {
      for (let i = sameStart; i < sameStart + context; i += 1) compacted.push(rows[i]);
      compacted.push({ type: "gap", text: `${sameRun - context * 2} unchanged lines`, key: `gap-${sameStart}` });
      for (let i = sameStart + sameRun - context; i < sameStart + sameRun; i += 1) compacted.push(rows[i]);
    }
    sameRun = 0;
  };

  rows.forEach((row, index) => {
    if (row.type === "same") {
      if (sameRun === 0) sameStart = index;
      sameRun += 1;
    } else {
      flushRun();
      compacted.push(row);
    }
  });
  flushRun();
  return compacted;
}
