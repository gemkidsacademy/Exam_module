// One meaning of Score and Accuracy on every exam report:
// Score = correct answers out of all the questions (the student's marks).
// Accuracy = correct answers out of the questions the student attempted.

function percent(part, whole) {
  return whole > 0 ? Math.round((part / whole) * 10000) / 100 : 0;
}

// Works on the overall counts and on a topic's counts.
export function scorePercent(counts) {
  return percent(counts?.correct ?? 0, counts?.total_questions ?? counts?.total ?? 0);
}

export function accuracyPercent(counts) {
  return percent(counts?.correct ?? 0, counts?.attempted ?? 0);
}

// Topics from weakest to strongest score, using the topic's own counts.
export function weakestFirst(improvementAreas, topics) {
  return (improvementAreas || [])
    .map((area) => {
      const counts = (topics || []).find((t) => t.topic === area.topic);
      return { ...area, score: counts ? scorePercent(counts) : area.score_percent ?? 0 };
    })
    .sort((a, b) => a.score - b.score);
}
