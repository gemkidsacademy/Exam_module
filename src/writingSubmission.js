// The server's words for an essay that is saved but that the AI has not marked.
const NOT_MARKED = "Writing is saved but has not been marked yet";

// "marked", "pending" (saved, not marked yet) or "failed" (may not be saved).
export async function submitWriting(url, body) {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    // Nothing left to submit: an earlier try reached the server and was marked.
    if (res.status === 404) return "marked";
    if (!res.ok) return "failed";

    const data = await res.json();
    return data.marking_pending ? "pending" : "marked";
  } catch (err) {
    console.error("Writing submission failed:", err);
    return "failed";
  }
}

export async function isWaitingForMarks(res) {
  if (res.status !== 404) return false;
  const data = await res.json().catch(() => null);
  return data?.detail === NOT_MARKED;
}

// Reports mix two scales: "percent" is a mark out of 25, "score_percent" is
// already a percentage.
export function writingScores(component) {
  component = component || {};
  if (component.score_percent != null) {
    const percent = Number(component.score_percent);
    return { percent, mark: Math.round((percent / 100) * 25) };
  }
  const mark = Number(component.percent ?? 0);
  return { percent: Math.round((mark / 25) * 100), mark };
}
