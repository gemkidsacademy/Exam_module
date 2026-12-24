import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import ExamSubmitNotice from "./components/ExamSubmitNotice";
import {
  getSavedAnswers,
  saveAnswers,
  submitExam,
  submitLeftoverAnswers,
  useSavedAnswers,
} from "./examDrafts";

const URL = "http://api/finish";
const questions = [{ q_id: 1 }, { q_id: 2 }];
const answers = { 1: "A" };

const save = (timeLeft = 600) =>
  saveAnswers({
    studentId: "s1",
    url: URL,
    body: { student_id: "s1", answers },
    answers,
    questions,
    timeLeft,
  });
const saved = (student = "s1", asked = questions) =>
  getSavedAnswers(student, URL, asked);
const reply = (status) => ({ status, ok: status < 400 });

beforeEach(() => {
  localStorage.clear();
  global.fetch = jest.fn();
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

test("answers come back for the same student and the same questions only", () => {
  save();
  expect(saved()).toEqual(answers);
  expect(saved("s2")).toBeNull();
  expect(saved("s1", [{ q_id: 9 }])).toBeNull();
});

test("answers are saved as they change, but only during the exam", () => {
  function Exam(props) {
    useSavedAnswers({ studentId: "s1", url: URL, body: {}, questions, timeLeft: 60, ...props });
    return null;
  }
  const { rerender } = render(<Exam active answers={answers} />);
  rerender(<Exam active answers={{ 1: "A", 2: "B" }} />);
  expect(saved()).toEqual({ 1: "A", 2: "B" });
  // A page that opens with no answers yet must not wipe what was saved.
  rerender(<Exam active answers={{}} />);
  rerender(<Exam active={false} answers={{ 1: "C" }} />);
  expect(saved()).toEqual({ 1: "A", 2: "B" });
});

test("a lost connection keeps the answers and offers to try again", async () => {
  render(<ExamSubmitNotice />);
  save();
  global.fetch.mockRejectedValueOnce(new Error("offline"));
  global.fetch.mockResolvedValueOnce(reply(502));
  global.fetch.mockResolvedValueOnce(reply(200));

  let result;
  act(() => {
    submitExam("s1", URL, { answers }).then((res) => (result = res));
  });

  for (let tries = 1; tries <= 2; tries += 1) {
    const button = await screen.findByText("Try again");
    expect(global.fetch).toHaveBeenCalledTimes(tries);
    expect(saved()).toEqual(answers);
    fireEvent.click(button);
  }

  await waitFor(() => expect(result?.status).toBe(200));
  expect(screen.queryByText("Try again")).toBeNull();
  expect(saved()).toBeNull();
  expect(JSON.parse(global.fetch.mock.calls[2][1].body)).toEqual({ answers });
});

test("a refusal that will not change is not repeated, and keeps the answers", async () => {
  save();
  global.fetch.mockResolvedValue(reply(404));
  expect((await submitExam("s1", URL, {})).status).toBe(404);
  expect(global.fetch).toHaveBeenCalledTimes(1);
  expect(saved()).toEqual(answers);
});

test("answers are handed in when their time ran out while the student was away", async () => {
  global.fetch.mockResolvedValue(reply(200));
  expect(await submitLeftoverAnswers("s1", URL)).toBe(false);
  save(600);
  expect(await submitLeftoverAnswers("s1", URL)).toBe(false);
  expect(global.fetch).not.toHaveBeenCalled();

  save(-1);
  expect(await submitLeftoverAnswers("s1", URL)).toBe(true);
  expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toEqual({
    student_id: "s1",
    answers,
  });
  expect(saved()).toBeNull();
});

test("a server that keeps refusing does not lock the student out", async () => {
  render(<ExamSubmitNotice />);
  save(-1);
  global.fetch.mockResolvedValue(reply(500));
  let done = false;
  act(() => {
    submitLeftoverAnswers("s1", URL).then(() => (done = true));
  });
  fireEvent.click(await screen.findByText("Try again"));
  await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(2));
  fireEvent.click(await screen.findByText("Try again"));
  await waitFor(() => expect(done).toBe(true));
  expect(global.fetch).toHaveBeenCalledTimes(3);
});
