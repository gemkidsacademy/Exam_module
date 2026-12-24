import React, { useEffect, useState } from "react";
import "./StudentExamReports.css";
import { essayMark } from "../essayMarks";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line
} from "recharts";

const BACKEND_URL = process.env.REACT_APP_API_URL;

if (!BACKEND_URL) {
  throw new Error("❌ REACT_APP_API_URL is not defined");
}

/* ============================
   CONSTANTS
============================ */

const READINESS_SCORE_MAP = {
  "Not Yet Selective Ready": 30,
  "Developing Selective Potential": 50,
  "Approaching Selective Readiness": 70,
  "Strong Selective Potential": 90,
  "Ready": 85,

  // Writing-specific
  "Very Competitive": 90,
  "Competitive": 75,
  "Needs Improvement": 45,

  // NAPLAN writing levels
  "Exceeding": 95,
  "Strong": 70,
  "Developing": 45,
  "Needs additional support": 20
};

const SECTION_GRADE_MAP = {
  A: 90,
  B: 75,
  C: 60,
  D: 40
};

/* ============================
   COMPONENT
============================ */

export default function StudentExamReports({
  centerCode
}) {
  console.log(centerCode);

  const [students, setStudents] = useState([]);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [studentDetails, setStudentDetails] = useState(null);

  // NEW: Student search state
  const [studentSearch, setStudentSearch] = useState("");
  const [showStudentResults, setShowStudentResults] = useState(false);

  const [availableDates, setAvailableDates] = useState([]);
  const [reports, setReports] = useState([]);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [selectedDate, setSelectedDate] = useState("");

  /* ============================
     Helpers
  ============================ */

  const parseSummaryNotes = (notes) => {
    if (!notes) return {};

    const result = {};

    notes.split(",").forEach((part) => {
      const [key, value] = part.split(":").map((s) => s.trim());

      if (key && value) {
        result[key.toLowerCase()] = value.replace("%", "");
      }
    });

    return result;
  };

  const formatExamName = (type) =>
    type
      ? type
          .replace("_", " ")
          .replace(/\b\w/g, (c) => c.toUpperCase())
      : "Unknown Exam";

  /* ============================
     Data Fetching
  ============================ */

  useEffect(() => {
    fetch(
      `${BACKEND_URL}/api/admin/students_center_specific?center_code=${centerCode}`
    )
      .then((res) => res.json())
      .then((data) =>
        setStudents(
          Array.isArray(data)
            ? data
            : []
        )
      );
  }, [centerCode]);

  useEffect(() => {
    if (!selectedStudentId) return;

    fetch(`${BACKEND_URL}/api/admin/students/${selectedStudentId}`)
      .then((res) => res.json())
      .then((data) => {
        setStudentDetails(data);
        setReports([]);
        setSelectedDate("");
      });
  }, [selectedStudentId]);

  useEffect(() => {
    if (!selectedStudentId) return;

    fetch(
      `${BACKEND_URL}/api/admin/students/${selectedStudentId}/selective-report-dates`
    )
      .then((res) => res.json())
      .then((data) =>
        setAvailableDates(
          Array.isArray(data) ? data : []
        )
      );
  }, [selectedStudentId]);

  useEffect(() => {
    if (!selectedStudentId || !selectedDate) return;

    setReportsLoading(true);

    fetch(
      `${BACKEND_URL}/api/admin/students/${selectedStudentId}/selective-reports?exam_date=${selectedDate}`
    )
      .then((res) => res.json())
      .then((data) =>
        setReports(
          Array.isArray(data) ? data : []
        )
      )
      .finally(() => setReportsLoading(false));
  }, [selectedStudentId, selectedDate]);

  /* ============================
     UI
  ============================ */

  return (
    <div className="student-exam-reports">
      <h2>Student Exam Reports</h2>

      {!studentDetails && (
        <>
          <label>Search Student</label>

          <input
            type="text"
            placeholder="Search student by ID or name..."
            value={studentSearch}
            onChange={(e) => {
              setStudentSearch(e.target.value);
              setShowStudentResults(true);
            }}
          />

          {/* Student search results */}
          {showStudentResults && studentSearch && (
            <div
              style={{
                width: "100%",
                border: "1px solid #ccc",
                borderTop: "none",
                backgroundColor: "#fff"
              }}
            >
              {students
                .filter((student) => {
                  const searchValue =
                    studentSearch.toLowerCase();

                  return (
                    String(student.student_id)
                      .toLowerCase()
                      .includes(searchValue) ||
                    String(student.name)
                      .toLowerCase()
                      .includes(searchValue)
                  );
                })
                .map((student) => (
                  <div
                    key={student.student_id}
                    onClick={() => {
                      setSelectedStudentId(
                        student.student_id
                      );

                      setStudentSearch(
                        `${student.student_id} - ${student.name}`
                      );

                      setShowStudentResults(false);
                    }}
                    style={{
                      padding: "10px",
                      borderBottom: "1px solid #ccc",
                      backgroundColor: "#fff",
                      color: "#222",
                      cursor: "pointer",
                      fontSize: "14px"
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor =
                        "#f5f5f5";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor =
                        "#fff";
                    }}
                  >
                    {student.student_id} – {student.name}
                  </div>
                ))}
            </div>
          )}
        </>
      )}

      {studentDetails && (
        <>
          <button
            onClick={() => {
              setSelectedStudentId("");
              setStudentDetails(null);
              setReports([]);
              setSelectedDate("");
              setStudentSearch("");
              setShowStudentResults(false);
            }}
          >
            ← Back
          </button>

          <h4>{studentDetails.name}</h4>

          <select
            value={selectedDate}
            onChange={(e) =>
              setSelectedDate(e.target.value)
            }
          >
            <option value="">
              -- Select Attempt Date --
            </option>

            {availableDates.map((date) => (
              <option key={date} value={date}>
                Week Starting - {date}
              </option>
            ))}
          </select>
        </>
      )}

      {reportsLoading && <p>Loading reports…</p>}

      {reports.map((report) => {
        console.log("REPORT OBJECT:", report);

        const sectionChartData =
          report.sections.map((s) => ({
            section: s.section_name,
            score:
              SECTION_GRADE_MAP[
                s.performance_band
              ] || 0
          }));

        const summary =
          parseSummaryNotes(
            report.summary_notes
          );

        return (
          <div
            key={report.id}
            className="exam-report-card"
          >
            <h4>
              {formatExamName(
                report.exam_type
              )}
            </h4>

            {/* Overall Readiness */}
            <div className="summary-box">
              <strong>
                {report.readiness_band}
              </strong>

              <div className="readiness-bar">
                <div
                  className="readiness-fill"
                  style={{
                    width: `${
                      READINESS_SCORE_MAP[
                        report.readiness_band
                      ] || 0
                    }%`
                  }}
                />
              </div>

              {/* Writing score */}
              {report.exam_type ===
                "writing" && (
                <p className="writing-score">
                  <strong>
                    Writing Score:
                  </strong>{" "}
                  {essayMark(report.overall_score, report)}
                </p>
              )}

              {report.exam_type ===
                "reading" && (
                <p className="reading-score">
                  <strong>
                    Overall Reading Score:
                  </strong>{" "}
                  {report.overall_score}%

                  {report.obtained_marks !==
                    undefined &&
                    report.total_marks !==
                      undefined && (
                      <>
                        {" "}
                        ({report.obtained_marks} /{" "}
                        {report.total_marks})
                      </>
                    )}
                </p>
              )}
            </div>

            {/* Mathematical Reasoning */}
            {report.exam_type ===
              "mathematical_reasoning" && (
              <p className="math-score">
                <strong>
                  Overall Mathematical Reasoning
                  Score:
                </strong>{" "}
                {report.overall_score}%

                {report.obtained_marks !==
                  undefined &&
                  report.total_marks !==
                    undefined && (
                    <>
                      {" "}
                      ({report.obtained_marks} /{" "}
                      {report.total_marks})
                    </>
                  )}
              </p>
            )}

            {/* Thinking Skills */}
            {report.exam_type ===
              "thinking_skills" && (
              <p className="thinking-score">
                <strong>
                  Overall Thinking Skills
                  Score:
                </strong>{" "}
                {report.overall_score}%

                {report.obtained_marks !==
                  undefined &&
                  report.total_marks !==
                    undefined && (
                    <>
                      {" "}
                      ({report.obtained_marks} /{" "}
                      {report.total_marks})
                    </>
                  )}
              </p>
            )}

            {/* Reading Section Performance */}
            {report.exam_type ===
              "reading" &&
              report.sections?.length > 0 && (
                <>
                  <h5>
                    Section Performance
                  </h5>

                  <div
                    style={{
                      width: "100%",
                      height: 220
                    }}
                  >
                    <ResponsiveContainer>
                      <BarChart
                        data={sectionChartData}
                      >
                        <XAxis dataKey="section" />
                        <YAxis
                          domain={[0, 100]}
                        />
                        <Tooltip />
                        <Bar
                          dataKey="score"
                          fill="#2563eb"
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </>
              )}

            <p className="report-disclaimer">
              {report.disclaimer}
            </p>
          </div>
        );
      })}
    </div>
  );
}