export const STAGES = ["new", "contacted", "proposal", "won", "lost"];

let nextId = 5;
const leads = [
  { id: 1, name: "Sundial Yoga", contact: "maya@sundial.example", source: "referral", stage: "won", value: 45000, notes: ["Signed for a 6-week brand shoot"], updatedAt: "2026-12-18T09:10:00.000Z" },
  { id: 2, name: "Petal & Stem", contact: "hello@petalandstem.example", source: "instagram", stage: "proposal", value: 28000, notes: ["Sent scope for Diwali campaign"], updatedAt: "2026-12-21T14:25:00.000Z" },
  { id: 3, name: "Node & Quill", contact: "events@nodeandquill.example", source: "walk-in", stage: "contacted", value: 12000, notes: [], updatedAt: "2026-12-22T11:00:00.000Z" },
  { id: 4, name: "VoltCharge", contact: "marketing@voltcharge.example", source: "linkedin", stage: "new", value: 90000, notes: [], updatedAt: "2026-12-23T16:45:00.000Z" },
];

export function listLeads({ stage, q } = {}) {
  let result = leads;
  if (stage) result = result.filter((lead) => lead.stage === stage);
  if (q) {
    const needle = q.toLowerCase();
    result = result.filter((lead) => `${lead.name} ${lead.contact}`.toLowerCase().includes(needle));
  }
  return [...result].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function findLead(id) {
  return leads.find((lead) => lead.id === id) || null;
}

export function addLead({ name, contact, source, value }) {
  const lead = {
    id: nextId++,
    name,
    contact,
    source,
    stage: "new",
    value,
    notes: [],
    updatedAt: new Date().toISOString(),
  };
  leads.push(lead);
  return lead;
}

export function moveLead(id, stage) {
  const lead = findLead(id);
  if (!lead) return null;
  lead.stage = stage;
  lead.updatedAt = new Date().toISOString();
  return lead;
}

export function addNote(id, text) {
  const lead = findLead(id);
  if (!lead) return null;
  lead.notes.push(text);
  lead.updatedAt = new Date().toISOString();
  return lead;
}

export function funnelStats() {
  const byStage = Object.fromEntries(STAGES.map((stage) => [stage, { count: 0, value: 0 }]));
  for (const lead of leads) {
    byStage[lead.stage].count += 1;
    byStage[lead.stage].value += lead.value;
  }
  const won = byStage.won.value;
  const open = byStage.new.value + byStage.contacted.value + byStage.proposal.value;
  const decided = won + byStage.lost.value;
  return {
    totalLeads: leads.length,
    pipelineValue: open,
    wonValue: won,
    winRate: decided === 0 ? 0 : Math.round((won / decided) * 100),
    byStage,
  };
}
