import React, { useState, useEffect } from "react";
import "./generate_exam.css";

export default function GenerateExam_oc_mathematical_reasoning({
  examType,
  mode,
  centerCode,
}) {
  const [loading, setLoading] = useState(false);
  const [generatedExam, setGeneratedExam] = useState(null);
  const [error, setError] = useState("");
  const [classYear, setClassYear] = useState("");
  const [availableDates, setAvailableDates] = useState([]);
  const [selectedDate, setSelectedDate] = useState("");
  const [availableBatches, setAvailableBatches] = useState([]);
  const [selectedBatchId, setSelectedBatchId] = useState("");

  const BACKEND_URL = process.env.REACT_APP_API_URL;

   /* ===========================
     Fetch Available Dates
  =========================== */
  useEffect(() => {
    const fetchDates = async () => {
      try {
        if (!classYear || mode !== "latest") return;
        setAvailableDates([]);
        setSelectedDate("");
        setAvailableBatches([]);
        setSelectedBatchId("");

        const response = await fetch(
          `${BACKEND_URL}/api/exams/oc-mathematical-reasoning-dates/${classYear}?center_code=${encodeURIComponent(centerCode)}`
        );

        if (!response.ok) {
          throw new Error("Failed to fetch dates");
        }

        const data = await response.json();

        console.log("📅 OC MR Dates Response:", data);

        setAvailableDates(data.dates || []);

        // auto select latest date
        if (data.dates?.length > 0) {
          setSelectedDate(data.dates[0]);
        }

      } catch (error) {
        console.error("❌ Failed to fetch dates:", error);
        setError("Failed to load dates");
      }
    };

    fetchDates();
  }, [classYear, mode, centerCode]);
  useEffect(() => {

  const fetchBatchIds = async () => {

    try {

      if (
        !classYear ||
        !selectedDate ||
        mode !== "latest"
      ) return;

      setSelectedBatchId("");
      setAvailableBatches([]);

      const params = new URLSearchParams({
        class_year: classYear,
        date: selectedDate,
        center_code: centerCode
      });

      const url =
        `${BACKEND_URL}/api/available-oc-mr-batches?${params.toString()}`;

      console.log(
        "📦 FETCH OC MR BATCHES:",
        url
      );

      const res = await fetch(url);

      if (!res.ok) {
        throw new Error(
          "Failed to load batch ids"
        );
      }

      const data = await res.json();

      console.log(
        "📦 OC MR BATCH RESPONSE:",
        data
      );

      setAvailableBatches(data);

      if (data.length > 0) {
        setSelectedBatchId(data[0]);
      }

    } catch (err) {

      console.error(err);

      setError(
        "Failed to load batch ids."
      );
    }
  };

  fetchBatchIds();

}, [classYear, selectedDate, mode, centerCode]);

  /* ===========================
     Generate OC Mathematical Reasoning Exam
  =========================== */
  const handleGenerateHomework_oc_mathematical_reasoning = async () => {

    if (!classYear) {
      setError("Please select class year");
      return;
    }
    if (mode === "latest" && !selectedBatchId) {
      setError("Please select a batch");
      return;
    }

    if (mode === "latest" && !selectedDate) {
      setError("Please select a date");
      return;
    }

    setLoading(true);
    setError("");
    setGeneratedExam(null);

    try {

      const payload = {
        class_year: classYear,
        center_code: centerCode,

        ...(mode === "latest" && {
          selected_date: selectedDate,
          batch_id: selectedBatchId
        })
      };

      console.log(
        "📤 Sending payload (OC MR homework):",
        payload
      );

      const endpoint =
        mode === "latest"
          ? "/api/exams/generate-oc-mathematical-reasoning-homework-latest"
          : "/api/exams/generate-oc-mathematical-reasoning-homework";

      const response = await fetch(
        `${BACKEND_URL}${endpoint}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(payload)
        }
      );

      const responseText = await response.text();
      const data = responseText
        ? JSON.parse(responseText)
        : {};

      console.log("📥 OC MR homework response:", data);

      if (!response.ok) {
        throw new Error(
          data.detail || "Failed to generate homework"
        );
      }

      setGeneratedExam(data);

      alert(
        mode === "latest"
          ? "Latest OC Mathematical Reasoning homework generated!"
          : "OC Mathematical Reasoning homework generated!"
      );

    } catch (error) {

      console.error(
        "❌ OC MR homework generation failed:",
        error
      );

      setError(
        error.message ||
        "Something went wrong while generating homework"
      );

    } finally {
      setLoading(false);
    }
  };


  const handleGenerateExam_oc_mathematical_reasoning = async () => {

    if (!classYear) {
      setError("Please select class year");
      return;
    }
    if (mode === "latest" && !selectedBatchId) {
      setError("Please select a batch");
      return;
    }

    if (mode === "latest" && !selectedDate) {
      setError("Please select a date");
      return;
    }

    setLoading(true);
    setError("");
    setGeneratedExam(null);

    try {

      const payload = {
        class_year: classYear,
        center_code: centerCode,

        ...(mode === "latest" && {
          selected_date: selectedDate,
          batch_id: selectedBatchId
        })
        };

      console.log(
        "📤 Sending payload (OC MR exam):",
        payload
      );

      const endpoint =
        mode === "latest"
          ? "/api/exams/generate-oc-mathematical-reasoning-latest"
          : "/api/exams/generate-oc-mathematical-reasoning";

      const response = await fetch(
        `${BACKEND_URL}${endpoint}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(payload)
        }
      );

      const responseText = await response.text();

      const data = responseText
        ? JSON.parse(responseText)
        : {};

      console.log("📥 OC MR exam response:", data);

      if (!response.ok) {
        throw new Error(
          data.detail ||
          "Failed to generate OC Mathematical Reasoning exam"
        );
      }

      setGeneratedExam(data);

      alert(
        mode === "latest"
          ? "Latest OC Mathematical Reasoning exam generated!"
          : "OC Mathematical Reasoning exam generated successfully!"
      );

    } catch (error) {

      console.error(
        "❌ OC MR exam generation failed:",
        error
      );

      setError(
        error.message ||
        "Something went wrong while generating the exam"
      );

    } finally {
      setLoading(false);
    }
  };


  /* ===========================
     UI
  =========================== */
  return (
    <div className="generate-exam-container">
      <h2>Generate OC Mathematical Reasoning Exam</h2>

      {error && <p className="error-text">{error}</p>}
      <label>Class Year:</label>
      <select
        value={classYear}
        onChange={(e) => setClassYear(e.target.value)}
        required
      >
        <option value="">Select Class Year</option>
        <option value="Year 3">Year 3</option>
        <option value="Year 4">Year 4</option>
        
      </select>
      {/* DATE DROPDOWN */}
        {mode === "latest" &&
          availableDates.length > 0 && (

          <div className="input-group">

            <label>Select Upload Date</label>

            <select
              value={selectedDate}
              onChange={(e) =>
                setSelectedDate(e.target.value)
              }
            >
              <option value="">
                -- Select Date --
              </option>

              {availableDates.map((date) => (
                <option
                  key={date}
                  value={date}
                >
                  {date}
                </option>
              ))}

            </select>

          </div>
        )}
        {mode === "latest" && (
          <div className="input-group">

            <label>Select Batch ID</label>

            <select
              value={selectedBatchId}
              onChange={(e) =>
                setSelectedBatchId(e.target.value)
              }
            >
              <option value="">
                -- Select Batch --
              </option>

              {availableBatches.map(
                (batchId, index) => (
                  <option
                    key={index}
                    value={batchId}
                  >
                    Batch #{batchId}
                  </option>
                )
              )}
            </select>
            <p
              style={{
                color: "red",
                marginTop: "8px",
                fontWeight: "500",
              }}
            >
              Make sure none of the questions are part of previously generated exam
            </p>

          </div>
        )}
      <button
        className="generate-btn blue-btn"
        onClick={handleGenerateExam_oc_mathematical_reasoning}
        disabled={loading}
      >
        {loading ? "Generating..." : "Generate Exam"}
      </button>
      <button
        className="generate-btn green-btn"
        onClick={handleGenerateHomework_oc_mathematical_reasoning}
        disabled={loading}
        style={{ marginTop: "10px" }}
      >
        {loading ? "Generating..." : "Generate Exam (Homework)"}
      </button>
      {generatedExam && (
        <div className="generated-output">

          <h3>Generated Exam</h3>

          <p>
            <strong>Exam ID:</strong>{" "}
            {generatedExam.exam_id}
          </p>

          <p>
            <strong>Total Questions:</strong>{" "}
            {generatedExam.total_questions}
          </p>

          {/* QUESTIONS */}
          <div className="questions-preview">

            {generatedExam.questions?.map(
              (question, index) => (

              <div
                key={question.q_id || index}
                className="question-card"
                style={{
                  border: "1px solid #ddd",
                  borderRadius: "10px",
                  padding: "20px",
                  marginTop: "20px",
                  background: "#fff"
                }}
              >

                {/* QUESTION HEADER */}
                <h4>
                  Question {question.q_id}
                </h4>

                {/* TOPIC + DIFFICULTY */}
                <div
                  style={{
                    marginBottom: "10px",
                    color: "#666",
                    fontSize: "14px"
                  }}
                >
                  Topic: {question.topic} |
                  Difficulty: {question.difficulty}
                </div>

                {/* BLOCKS */}
                {question.blocks?.map(
                  (block, blockIndex) => {

                  // TEXT BLOCK
                  if (block.type === "text") {
                    return (
                      <p
                        key={blockIndex}
                        style={{
                          marginBottom: "12px",
                          lineHeight: "1.6"
                        }}
                      >
                        {block.content}
                      </p>
                    );
                  }

                  // IMAGE BLOCK
                  if (block.type === "image") {
                    return (
                      <img
                        key={blockIndex}
                        src={block.content}
                        alt="question"
                        style={{
                          maxWidth: "100%",
                          marginBottom: "12px",
                          borderRadius: "8px"
                        }}
                      />
                    );
                  }

                  return null;
                })}

                {/* OPTIONS */}
                <div
                  style={{
                    marginTop: "15px"
                  }}
                >

                  {question.options &&
                    Object.entries(question.options).map(
                      ([key, value]) => (

                      <div
                        key={key}
                        style={{
                          padding: "8px 12px",
                          border: "1px solid #eee",
                          borderRadius: "6px",
                          marginBottom: "8px"
                        }}
                      >
                        <strong>{key}.</strong> {value}
                      </div>
                    ))}

                </div>

                {/* CORRECT ANSWER */}
                <div
                  style={{
                    marginTop: "15px",
                    fontWeight: "bold",
                    color: "green"
                  }}
                >
                  Correct Answer: {question.correct}
                </div>

              </div>
            ))}

          </div>
        </div>
      )}
    </div>
  );
}
