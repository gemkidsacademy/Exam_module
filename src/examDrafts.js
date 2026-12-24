import { useEffect, useRef } from "react";

// Keeps a student's answers on this device while an exam is open, and makes
// sure that finished answers reach the server.

const PREFIX = "exam-answers";
// How often answers from an earlier visit are offered to a server that refuses
// them, before the student is let through to the exam.
const LEFTOVER_TRIES = 3;

const draftKey = (studentId, url) => `${PREFIX}:${studentId}:${url}`;

// Answers belong to the questions they were given for.
function fingerprint(questions) {
  const text = JSON.stringify(questions) || "";
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) {
    hash = (Math.imul(hash, 31) + text.charCodeAt(i)) | 0;
  }
  return `${text.length}:${hash}`;
}

function readDraft(studentId, url) {
  try {
    return JSON.parse(localStorage.getItem(draftKey(studentId, url)));
  } catch (err) {
    return null;
  }
}

export function clearSavedAnswers(studentId, url) {
  try {
    localStorage.removeItem(draftKey(studentId, url));
  } catch (err) {
    // Storage is switched off, so there is nothing to clear.
  }
}

const isEmpty = (answers) =>
  !answers || (typeof answers === "object" && !Object.keys(answers).length);

export function saveAnswers({ studentId, url, body, answers, questions, timeLeft }) {
  if (isEmpty(answers)) return;
  try {
    localStorage.setItem(
      draftKey(studentId, url),
      JSON.stringify({
        body,
        answers,
        questions: fingerprint(questions),
        endsAt: Date.now() + timeLeft * 1000,
      })
    );
  } catch (err) {
    console.error("Answers could not be kept on this device:", err);
  }
}

// Saves on every change of answer. `body` is what the submit address expects.
export function useSavedAnswers({ active, ...draft }) {
  const latest = useRef(draft);
  latest.current = draft;

  useEffect(() => {
    if (active) saveAnswers(latest.current);
  }, [active, draft.answers]);
}

// The answers saved for exactly these questions, or null.
export function getSavedAnswers(studentId, url, questions) {
  const draft = readDraft(studentId, url);
  return draft?.questions === fingerprint(questions) ? draft.answers : null;
}

// ---------- Sending ----------

let waiting = null;
const listeners = new Set();

function setWaiting(retry) {
  waiting = retry;
  listeners.forEach((listener) => listener());
}

export const subscribeToFailedSubmit = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
// A function that tries again, or null when nothing is waiting to be sent.
export const getFailedSubmit = () => waiting;

const studentPressesTryAgain = () =>
  new Promise((resolve) => {
    setWaiting(() => {
      setWaiting(null);
      resolve();
    });
  });

// Worth sending again: no connection, signed out, or a problem on the server.
const canRetry = (res) =>
  !res || res.status >= 500 || [401, 403, 408, 429].includes(res.status);

async function send(url, body, maxRefusals = Infinity) {
  let refusals = 0;
  for (;;) {
    let res = null;
    try {
      res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
    } catch (err) {
      console.error("Exam could not be submitted:", err);
    }

    if (res) refusals += 1;
    if (!canRetry(res) || refusals >= maxRefusals) return res;
    await studentPressesTryAgain();
  }
}

// Settles once the server has answered. Until then the student sees
// ExamSubmitNotice and can try again.
export async function submitExam(studentId, url, body) {
  const res = await send(url, body);
  if (res.ok) clearSavedAnswers(studentId, url);
  return res;
}

// Call before starting an exam. If its time ran out while the student was away,
// the answers they gave are handed in, because starting it would close it empty.
// Returns whether anything was handed in.
export async function submitLeftoverAnswers(studentId, url) {
  const draft = readDraft(studentId, url);
  if (!draft || draft.endsAt > Date.now()) return false;
  const res = await send(url, draft.body, LEFTOVER_TRIES);
  clearSavedAnswers(studentId, url);
  return Boolean(res?.ok);
}
