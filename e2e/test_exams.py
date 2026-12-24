"""Students sit every exam in a real browser, and things go wrong."""
import copy
import json
import re
from datetime import timedelta

import pytest
from playwright.sync_api import expect

# On the page of every question, so that a test can find an option to pick.
OPTIONS = {"A": "wombat", "B": "kangaroo", "C": "possum", "D": "emu"}
QUESTION = [{"type": "text", "content": "Which animal hops?"}]
CHOICE = [{"q_id": 1, "topic": "Logic", "correct": "B", "correct_answer": "B",
           "blocks": QUESTION, "question_blocks": QUESTION, "options": OPTIONS}]
NAPLAN = [{"id": 1, "topic": "Animals", "difficulty": "easy", "question_type": 1,
           "question_blocks": QUESTION, "options": OPTIONS, "correct_answer": "B"}]
NAPLAN_READING = [{
    "question_id": "q-1", "passage_id": "p", "topic": "Animals", "question_type": 1,
    "exam_bundle": {"question_type": 1, "options": OPTIONS, "correct_answer": ["B"],
                    "question_blocks": [
                        {"type": "reading", "extracts": [
                            {"extract_id": "A", "title": "Hopping", "content": "They hop."}]},
                        *QUESTION]}}]
READING = {"sections": [{
    "section_id": "s", "question_type": "main_idea", "topic": "main_idea",
    "answer_options": OPTIONS, "reading_material": {"title": "Hopping", "content": "They hop."},
    "questions": [{"question_id": "s_Q1", "question_number": 1,
                   "question_text": "Which animal hops?", "correct_answer": "B"}]}]}

# Long enough to be sent for marking.
ESSAY = "The rain fell on the tin roof all night and the frogs began to sing. " * 4

THINKING, MATHS = "thinking_skills", "mathematical_reasoning"
# (program, subject button): (exam table, homework table, columns)
EXAMS = {
    ("naplan", "Numeracy"): (
        "ExamNaplanNumeracy", "ExamNaplanNumeracyHomework",
        {"year": 5, "subject": "numeracy", "difficulty": "easy", "questions": NAPLAN}),
    ("naplan", "Language"): (
        "ExamNaplanLanguageConventions", "ExamNaplanLanguageConventionsHomework",
        {"year": 5, "subject": "language conventions", "difficulty": "easy",
         "questions": NAPLAN}),
    ("naplan", "Reading"): (
        "ExamNaplanReading", "ExamNaplanReadingHomework",
        {"year": 5, "subject": "reading", "difficulty": "easy", "questions": NAPLAN_READING}),
    ("selective", "Thinking"): (
        "Exam", "HomeWorkExam", {"class_year": 5, "subject": THINKING, "questions": CHOICE}),
    ("selective", "Mathematical"): (
        "Exam", "HomeworkExamMathematicalReasoning",
        {"class_year": 5, "subject": MATHS, "questions": CHOICE}),
    ("oc", "Thinking"): (
        "Exam", "HomeworkExamOCThinkingSkills",
        {"class_year": 5, "subject": THINKING, "questions": CHOICE}),
    ("oc", "Mathematical"): (
        "Exam", "HomeworkExamOCMathematicalReasoning",
        {"class_year": 5, "subject": MATHS, "questions": CHOICE}),
}
for program in ("selective", "oc"):
    EXAMS[program, "Reading"] = (
        "GeneratedExamReading", "GeneratedHomeworkReading",
        {"class_year": "5", "subject": "reading_comprehension", "difficulty": "mixed",
         "total_questions": 1, "exam_json": READING})
for program in ("naplan", "selective", "oc"):
    EXAMS[program, "Writing"] = (
        "GeneratedExamWriting", "GeneratedHomeworkWriting",
        {"class_year": "5" if program == "naplan" else "Year 5", "subject": "writing",
         "topic": "Story", "difficulty": "easy", "question_text": "Write about rain.",
         "duration_minutes": 30, "is_current": True})

HOME = {"naplan": "/NAPLAN", "selective": "/SelectiveDashboard", "oc": "/OCDashboard"}
every_exam = pytest.mark.parametrize(
    "program, subject, homework",
    [(*exam, homework) for homework in (False, True) for exam in EXAMS],
    ids=lambda value: {True: "homework", False: "exam"}.get(value, value))

SAVED_ANSWERS = """Object.entries(localStorage)
    .filter(([key]) => key.startsWith("exam-answers"))
    .map(([, saved]) => JSON.parse(saved).answers)"""


class Sitting:
    """One student with one exam."""

    def __init__(self, main, db, page, program, subject, homework):
        self.main, self.db, self.page = main, db, page
        self.program, self.subject, self.homework = program, subject, homework
        self.writing = subject == "Writing"
        self.offline = False
        self.questions = 1
        self.sent = []  # "start", or the answers in a submission
        exam, home, columns = EXAMS[program, subject]
        if home == "HomeworkExamOCThinkingSkills" and homework:
            columns = {**columns, "difficulty": "easy"}
        db.add(getattr(main, home if homework else exam)(
            class_name=program, center_code="SYD", **columns))
        db.commit()
        page.context.route(re.compile("/api/.*(start|finish|submit)"), self.on_request)

    def on_request(self, route):
        request = route.request
        if request.method == "POST" and re.search("finish|submit", request.url):
            body = json.loads(request.post_data)
            self.sent.append(body.get("answers") or body.get("answer_text"))
            if self.offline:
                return route.abort()
        elif request.method == "POST":
            self.sent.append("start")
        route.continue_()

    @property
    def answer_box(self):
        return self.page.locator(".ProseMirror") if self.writing \
            else self.page.get_by_text(OPTIONS["B"]).last

    def open_exam(self):
        """From the dashboard, through the welcome pages, to whatever comes next."""
        page = self.page
        page.get_by_role("button", name=re.compile(
            "^Homework" if self.homework else "^Active exams")).click()
        page.get_by_role("button", name=re.compile(self.subject)).click()
        onwards = page.get_by_role("button", name=re.compile("^(Next|Start|Begin)"))
        for _ in range(100):
            if self.sent:
                return
            if onwards.first.is_visible():
                onwards.first.click()
            page.wait_for_timeout(100)
        raise AssertionError("the exam did not start")

    def answer(self):
        self.answer_box.click()
        if self.writing:
            self.page.keyboard.insert_text(ESSAY)
        self.page.wait_for_function(f"({SAVED_ANSWERS}).length === 1")
        return self.page.evaluate(SAVED_ANSWERS)[0]

    def hand_in(self):
        for _ in range(self.questions - 1):
            self.page.get_by_role("button", name=re.compile("^Next")).last.click()
        self.page.get_by_role("button", name=re.compile("^(Finish|Submit)")).first.click()
        self.page.get_by_role("button", name=re.compile("^(Yes|Finish|Submit)")).last.click()

    def expect_result(self):
        # The AI is off in these tests, so an essay waits for its mark.
        result = "Your writing is saved" if self.writing else re.compile("Attempted")
        expect(self.page.get_by_text(result).first).to_be_visible()
        assert self.page.evaluate(SAVED_ANSWERS) == []


def log_in(page, site, program):
    page.goto(site)
    page.get_by_placeholder("Username").fill(program)
    page.get_by_placeholder("Password").fill("x")
    page.get_by_role("button", name="Login").click()
    page.wait_for_url(f"**{HOME[program]}")


@pytest.fixture
def sitting(main, db, page, site, program, subject, homework):
    log_in(page, site, program)
    opened = Sitting(main, db, page, program, subject, homework)
    opened.open_exam()
    return opened


@every_exam
def test_answers_survive_a_refresh_and_a_lost_connection(sitting):
    page = sitting.page
    answers = sitting.answer()

    page.reload()
    sitting.sent.clear()
    sitting.open_exam()  # still logged in
    sitting.answer_box.wait_for()
    sitting.sent.clear()

    sitting.offline = True
    sitting.hand_in()
    expect(page.get_by_text(re.compile("Your (answers were|writing was) not submitted"))
           ).to_be_visible()
    sitting.offline = False
    page.get_by_role("button", name="Try again").click()
    sitting.expect_result()
    assert sitting.sent == [answers, answers]


@every_exam
def test_answers_are_handed_in_when_time_runs_out_while_away(sitting):
    page, main = sitting.page, sitting.main
    answers = sitting.answer()

    page.goto("about:blank")
    for table in main.Base.metadata.sorted_tables:
        for column in ("started_at", "start_time"):
            if table.name.startswith("student") and column in table.c:
                sitting.db.execute(table.update().values(
                    {column: table.c[column] - timedelta(hours=2)}))
    sitting.db.commit()
    page.goto(f"http://localhost:3000{HOME[sitting.program]}")
    page.evaluate("""() => {
        for (const [key, saved] of Object.entries(localStorage))
            if (key.startsWith("exam-answers"))
                localStorage[key] = JSON.stringify({ ...JSON.parse(saved), endsAt: 1 });
    }""")
    sitting.sent.clear()
    sitting.open_exam()

    if (sitting.program, sitting.subject, sitting.homework) == ("selective", "Mathematical", True):
        # This homework can always be opened again, so it carries on instead.
        sitting.answer_box.wait_for()
        assert sitting.sent == ["start"]
        sitting.hand_in()
        sitting.expect_result()
        assert sitting.sent == ["start", answers]
        return
    sitting.expect_result()
    assert sitting.sent[0] == answers


def four_questions(columns):
    """The same exam with its one question asked four times."""
    columns = copy.deepcopy(columns)
    if "exam_json" in columns:
        section, = columns["exam_json"]["sections"]
        section["questions"] = [
            {**section["questions"][0], "question_id": f"s_Q{i}", "question_number": i}
            for i in range(1, 5)]
        return {**columns, "total_questions": 4}
    question, = columns["questions"]
    key = next(k for k in ("q_id", "id", "question_id") if k in question)
    columns["questions"] = [
        {**question, key: f"q-{i}" if key == "question_id" else i} for i in range(1, 5)]
    return columns


@pytest.mark.parametrize("program,subject,homework", [
    pytest.param(program, subject, homework,
                 id=f"{program} {subject}{' homework' if homework else ''}")
    for program, subject in EXAMS if subject != "Writing" for homework in (False, True)])
def test_score_is_out_of_all_questions_and_accuracy_out_of_those_attempted(
        main, db, page, site, monkeypatch, program, subject, homework):
    exam, home, columns = EXAMS[program, subject]
    monkeypatch.setitem(EXAMS, (program, subject), (exam, home, four_questions(columns)))
    log_in(page, site, program)
    sitting = Sitting(main, db, page, program, subject, homework)
    sitting.questions = 4
    sitting.open_exam()
    sitting.answer()  # the first question only, and correctly
    sitting.hand_in()
    sitting.expect_result()
    shown = " ".join(page.locator("body").inner_text().split())
    assert re.search(r"Score\b.{0,30}?\b25(\.00)?\s?%", shown, re.I), shown
    assert re.search(r"Accuracy:? ?100(\.00)?\s?%", shown, re.I), shown


@pytest.mark.parametrize("program", HOME)
def test_logging_out(page, site, program):
    log_in(page, site, program)
    page.get_by_text(re.compile("^log ?out$", re.I)).last.click()
    expect(page.get_by_placeholder("Password")).to_be_visible()
    page.goto(site + HOME[program])
    expect(page.get_by_placeholder("Password")).to_be_visible()


OFFICIAL_MARKS = {
    "text_type": "narrative", "overall_score": 24, "max_score": 47,
    "selective_readiness_band": "Strong", "teacher_feedback": "A lively story.",
    "categories": {
        "audience": {"label": "Audience", "score": 4, "max_score": 6,
                     "strengths": ["A strong opening."], "improvements": ["Slow down."]},
        "spelling": {"label": "Spelling", "score": 5, "max_score": 6,
                     "strengths": ["Hard words are right."], "improvements": []}}}
EARLIER_MARKS = {
    "overall_score": 20, "selective_readiness_band": "Ready", "teacher_feedback": "Good.",
    "categories": {"ideas_content": {"score": 4, "strengths": ["Clear."], "improvements": []}}}


SELECTIVE_MARKS = {
    "overall_score": 19, "max_score": 25, "teacher_feedback": "A lively story.",
    "selective_readiness_band": "On track for Selective with minor improvements",
    "categories": {
        "set_a": {"label": "Content, Form, Organisation and Style", "score": 12, "max_score": 15,
                  "strengths": ["Content: a strong opening."], "improvements": []},
        "set_b": {"label": "Sentences, Punctuation and Spelling", "score": 7, "max_score": 10,
                  "strengths": [], "improvements": ["Spelling: check harder words."]}}}
MARKED_ESSAYS = {
    "naplan": ("naplan", OFFICIAL_MARKS, [
        "Writing Score: 24 / 47", "NAPLAN level", "10 official NAPLAN criteria", "4 / 6",
        "A strong opening.", "Slow down."]),
    "naplan earlier": ("naplan", EARLIER_MARKS, [
        "Writing Score: 20 / 25", "Naplan Readiness", "Ideas & Content", "4 / 5"]),
    "selective": ("selective", SELECTIVE_MARKS, [
        "Writing Score: 19 / 25", "Selective Readiness", "two parts", "12 / 15", "7 / 10",
        "Content: a strong opening.", "Spelling: check harder words."]),
    "selective earlier": ("selective", EARLIER_MARKS, [
        "Writing Score: 20 / 25", "Ideas & Content", "4 / 5", "Clear."]),
}


@pytest.mark.parametrize("program,subject,homework,evaluation,shown", [
    pytest.param(program, "Writing", homework, evaluation, shown,
                 id=f"{name}{' homework' if homework else ''}")
    for name, (program, evaluation, shown) in MARKED_ESSAYS.items()
    for homework in (False, True)])
def test_a_marked_essay_shows_the_criteria_it_was_marked_with(sitting, evaluation, shown):
    result = {"score": evaluation["overall_score"], "attempt_id": 1, "evaluation": evaluation,
              "selective_readiness_band": evaluation["selective_readiness_band"],
              "max_score": evaluation.get("max_score", 25), "advisory": ""}
    page = sitting.page
    page.route(re.compile("writing/submit|submit-homework-writing"),
               lambda route: route.fulfill(json={"message": "Submitted"}))
    page.route(re.compile("writing/result|homework-writing-report"),
               lambda route: route.fulfill(json=result))
    page.route(re.compile("history-by-attempt"),
               lambda route: route.fulfill(json=[{**result, "date": "24 Dec 2026"}]))
    sitting.answer()
    sitting.hand_in()
    for text in shown:
        expect(page.get_by_text(text).first).to_be_visible()
