// The "Generate AI Explanation" button, shared by every review page.

export const EXPLANATION_FAILED =
  "⚠️ The explanation could not be loaded. Please try again.";

// True when there is nothing to show yet, or the last try failed.
export function needsExplanation(explanation) {
  return !explanation || explanation === EXPLANATION_FAILED;
}

// Ask for an explanation. Always returns text to show, never throws.
//   program   selective, oc or naplan
//   question  the question as the review has it: question_type, question_text,
//             question_blocks (or blocks), options and correct_answer
export async function fetchExplanation(
  apiBase,
  { program, subject, question, passage = null }
) {
  try {
    const response = await fetch(`${apiBase}/api/ai/explain-question`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        student_id: sessionStorage.getItem("student_id"),
        program,
        subject,
        question,
        passage,
      }),
    });
    if (!response.ok) throw new Error(`Explanation failed: ${response.status}`);

    const data = await response.json();
    return data.explanation || EXPLANATION_FAILED;
  } catch (err) {
    console.error(err);
    return EXPLANATION_FAILED;
  }
}

// A NAPLAN Reading question keeps its parts in exam_bundle.
export function naplanReadingRequest(q) {
  const blocks = q.exam_bundle?.question_blocks || [];
  return {
    program: "naplan",
    subject: "Reading",
    question: {
      question_type: q.question_type,
      question_blocks: blocks.filter((b) => b.type !== "reading"),
      options: q.exam_bundle?.options || q.exam_bundle?.image_options || null,
      correct_answer: q.exam_bundle?.correct_answer ?? null,
    },
    passage: blocks.find((b) => b.type === "reading") || null,
  };
}
