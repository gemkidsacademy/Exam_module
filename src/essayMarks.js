// What an essay's mark is out of. New NAPLAN essays use the ten official
// criteria (47 for a narrative, 48 for a persuasive text). New Selective essays
// have two parts, out of 15 and 10. Both carry their own maximum and names. All
// other essays, and earlier ones, are out of 25 with five categories.

const OLD_CATEGORIES = {
  audience_purpose_form: "Audience, Purpose & Form",
  ideas_content: "Ideas & Content",
  structure_organisation: "Structure & Organisation",
  language_vocabulary: "Language & Vocabulary",
  grammar_spelling_punctuation: "Grammar, Spelling & Punctuation",
};

export function essayMaximum(marked) {
  return marked?.max_score || 25;
}

export function essayMark(score, marked) {
  return `${score} / ${essayMaximum(marked)}`;
}

export function essayPercent(score, marked) {
  return Math.round(((Number(score) || 0) / essayMaximum(marked)) * 100);
}

// Marked with NAPLAN's or the Department's own criteria, not the five earlier ones.
export function hasOwnCriteria(evaluation) {
  return Boolean(evaluation?.max_score);
}

export function isNaplanEssay(evaluation) {
  return Boolean(evaluation?.text_type);
}

// The label, mark and comments for each category.
export function essayCategories(evaluation) {
  return Object.entries(evaluation?.categories || {}).map(([key, item]) => ({
    key,
    label: item.label || OLD_CATEGORIES[key] || key,
    mark: `${item.score} / ${item.max_score || 5}`,
    strengths: item.strengths || [],
    improvements: item.improvements || [],
  }));
}
