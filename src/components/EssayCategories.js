import React from "react";
import { essayCategories } from "../essayMarks";

function Comments({ comments }) {
  if (comments.length === 0) return <p className="na-text">N/A</p>;
  return (
    <ul>
      {comments.map((comment, index) => (
        <li key={index}>{comment}</li>
      ))}
    </ul>
  );
}

// Each part of a marked essay, with its mark and the comments for the student.
export default function EssayCategories({ evaluation }) {
  return essayCategories(evaluation).map((category) => (
    <section key={category.key}>
      <h3>{category.label}</h3>

      <p>{category.mark}</p>

      <p className="section-label">Strengths</p>

      <Comments comments={category.strengths} />

      <p className="section-label">Improvements Needed</p>

      <Comments comments={category.improvements} />
    </section>
  ));
}
