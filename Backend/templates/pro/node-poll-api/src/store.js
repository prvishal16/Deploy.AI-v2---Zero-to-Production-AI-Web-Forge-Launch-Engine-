let nextPoll = 3;

const polls = [
  {
    id: "poll_1",
    question: "Where should the team offsite be this year?",
    options: [{ id: "o1", text: "Coorg homestay" }, { id: "o2", text: "Pondicherry beach house" }, { id: "o3", text: "Wayanad treehouse" }],
    votes: { o1: ["v_asha", "v_rahul", "v_divya"], o2: ["v_nikhil"], o3: ["v_asha2"] },
    open: true,
    endsOn: "2026-12-31",
  },
  {
    id: "poll_2",
    question: "Best chai in the office?",
    options: [{ id: "o1", text: "Cutting chai" }, { id: "o2", text: "Ginger chai" }],
    votes: { o1: ["v_divya"], o2: ["v_rahul", "v_nikhil", "v_meera"] },
    open: true,
    endsOn: "2026-12-28",
  },
];

function pollView(poll) {
  const total = Object.values(poll.votes).reduce((sum, voters) => sum + voters.length, 0);
  return {
    id: poll.id,
    question: poll.question,
    open: poll.open,
    endsOn: poll.endsOn,
    totalVotes: total,
    options: poll.options.map((option) => {
      const count = poll.votes[option.id]?.length || 0;
      return { ...option, votes: count, percent: total === 0 ? 0 : Math.round((count / total) * 100) };
    }),
  };
}

export function listPolls() {
  return polls.map(pollView);
}

export function getPoll(id) {
  const poll = polls.find((item) => item.id === id);
  return poll ? pollView(poll) : null;
}

export function createPoll({ question, options, endsOn }) {
  const id = `poll_${nextPoll++}`;
  const poll = {
    id,
    question,
    options: options.map((text, index) => ({ id: `o${index + 1}`, text })),
    votes: {},
    open: true,
    endsOn: endsOn || null,
  };
  polls.push(poll);
  return pollView(poll);
}

export function vote(pollId, optionId, voter) {
  const poll = polls.find((item) => item.id === pollId);
  if (!poll) return { status: 404, error: "Poll not found" };
  if (!poll.open) return { status: 409, error: "This poll is closed" };
  if (!poll.options.some((option) => option.id === optionId)) {
    return { status: 400, error: "Unknown option for this poll" };
  }
  const alreadyVoted = Object.values(poll.votes).some((voters) => voters.includes(voter));
  if (alreadyVoted) return { status: 409, error: "This voter has already voted in this poll" };
  (poll.votes[optionId] ||= []).push(voter);
  return { status: 201, poll: pollView(poll) };
}

export function setPollOpen(pollId, open) {
  const poll = polls.find((item) => item.id === pollId);
  if (!poll) return null;
  poll.open = open;
  return pollView(poll);
}
