  import React, { useState, useEffect } from "react";
  import { useEditor, EditorContent } from "@tiptap/react";
  import StarterKit from "@tiptap/starter-kit";
  import { useNavigate } from "react-router-dom";
  import {
  essayCategories,
  essayMark,
  essayMaximum,
  essayPercent,
  hasOfficialCriteria
} from "../essayMarks";
  import { TextStyle } from "@tiptap/extension-text-style";
  import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  List,
  ListOrdered,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Undo2,
  Redo2
} from "lucide-react";
  import Underline from "@tiptap/extension-underline";
  
  import TextAlign from "@tiptap/extension-text-align";
  import useVariant from "../hooks/useVariant";
  import "./WritingComponent.css";
  import WritingSubmitNotice from "./WritingSubmitNotice";
  import { isWaitingForMarks, submitWriting } from "../writingSubmission";
  import {
    clearSavedAnswers,
    getSavedAnswers,
    submitLeftoverAnswers,
    useSavedAnswers
  } from "../examDrafts";
  


  const API_BASE = process.env.REACT_APP_API_URL 
  //const API_BASE= "http://localhost:8000";
  console.log("🧪 API_BASE:", API_BASE);

  if (!API_BASE) {
    throw new Error("❌ REACT_APP_API_URL is not defined");
  }

  const parseWritingPrompt = (text) => {
      if (!text) return {};
    
      const sections = {};
      const regex =
        /(TITLE|TASK|STATEMENT|INSTRUCTIONS|OPENING SENTENCE|GUIDELINES):([\s\S]*?)(?=(TITLE|TASK|STATEMENT|INSTRUCTIONS|OPENING SENTENCE|GUIDELINES):|$)/g;
    
      let match;
      while ((match = regex.exec(text)) !== null) {
        const key = match[1].toLowerCase().replace(" ", "_");
        const value = match[2].trim();
        sections[key] = value;
      }
    
      return sections;
    };
  const clamp = (value, min, max) =>
    Math.min(Math.max(value, min), max);

  function EssayComments({ comments }) {
  if (comments.length === 0) return <p className="na-text">N/A</p>;
  return (
    <ul>
      {comments.map((comment, index) => (
        <li key={index}>{comment}</li>
      ))}
    </ul>
  );
}

  export default function NaplanWriting({
  studentId,
  mode: parentMode,
  variant: parentVariant,
  onExamStart,
  onExamFinish,
  onBackToDashboard
}) {
  
    /* -----------------------------------------------------------
       STATE
    ----------------------------------------------------------- */
    const [exam, setExam] = useState(null);
    const variant = useVariant(parentVariant);
    const isHomework = parentMode === "homework" || variant === "homework";
    const [examActive, setExamActive] = useState(false);
    const navigate = useNavigate();
    const CustomTextStyle = TextStyle.extend({
      addAttributes() {
        return {
          fontSize: {
            default: null,
            parseHTML: element => element.style.fontSize,
            renderHTML: attributes => {
              if (!attributes.fontSize) return {};
              return {
                style: `font-size: ${attributes.fontSize}`,
              };
            },
          },
        };
      },
    });

    const [timeLeft, setTimeLeft] = useState(0);
    
    const [history, setHistory] = useState([]);
    const [selectedAttempt, setSelectedAttempt] = useState(null);
    const [answerText, setAnswerText] = useState("");
    const [completed, setCompleted] = useState(false);
    const [loading, setLoading] = useState(true);
    const [showPrompt, setShowPrompt] = useState(true);
    const [result, setResult] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    // null, "failed" or "pending"
    const [submitProblem, setSubmitProblem] = useState(null);
    const [showConfirmFinish, setShowConfirmFinish] = useState(false);

    const finishUrl = `${API_BASE}${
      parentMode === "homework"
        ? "/api/student/submit-homework-writing"
        : "/api/exams/writing/submit"
    }?student_id=${studentId}`;
    const submission = {
      answer_text: answerText,
      writing_type: exam?.writing_type || ""
    };

    // Answers are kept on this device until the server has them.
    useSavedAnswers({
      active: examActive && !completed,
      studentId,
      url: finishUrl,
      body: submission,
      answers: answerText,
      questions: exam?.question_text,
      timeLeft
    });

    


    const loadResultByAttempt = async (attemptId) => {
      setExam(null);
      setExamActive(false);
      setCompleted(true);
      setLoading(true);

      const endpoint =
        isHomework
          ? `/api/student/homework-writing-result-by-attempt?attempt_id=${attemptId}`
          : `/api/exams/writing/result-by-attempt?attempt_id=${attemptId}`;

      const res = await fetch(`${API_BASE}${endpoint}`);
      const data = await res.json();

      setResult(data);
      setLoading(false);
    };


    const parsedPrompt = React.useMemo(() => {
      if (!exam?.question_text) return {};
      return parseWritingPrompt(exam.question_text);
    }, [exam]);
    useEffect(() => {
  if (!examActive) return;
  if (!exam) return;

  const handleBeforeUnload = (e) => {
    e.preventDefault();
    e.returnValue = ""; // 🔥 browser confirmation
  };

  window.addEventListener("beforeunload", handleBeforeUnload);

  return () => {
    window.removeEventListener("beforeunload", handleBeforeUnload);
  };
}, [examActive, exam]);
    useEffect(() => {
      if (!result?.attempt_id) return;

      const endpoint =
        parentMode === "homework"
          ? `/api/student/homework-writing-history-by-attempt?attempt_id=${result.attempt_id}`
          : `/api/exams/writing/history-by-attempt?attempt_id=${result.attempt_id}`;

      fetch(`${API_BASE}${endpoint}`)
        .then(res => res.json())
        .then(data => {
          setHistory(data);

          // default = latest snapshot (first item)
          if (data.length > 0 && !selectedAttempt) {
            const latestId = data[0].attempt_id;
            setSelectedAttempt(latestId);
            
          }
        })
        .catch(err => {
          console.error("❌ Failed to load history:", err);
        });
    }, [result?.attempt_id, variant]);
    useEffect(() => {
  const blockKeys = (e) => {
    if (
      (e.ctrlKey || e.metaKey) &&
      ["c", "v", "x"].includes(e.key.toLowerCase())
    ) {
      e.preventDefault();
    }
  };

  document.addEventListener("keydown", blockKeys);

  return () => {
    document.removeEventListener("keydown", blockKeys);
  };
}, []);
   
    useEffect(() => {
      if (!examActive) return;

      const prevent = (e) => e.preventDefault();

      document.addEventListener("copy", prevent);
      document.addEventListener("cut", prevent);
      document.addEventListener("paste", prevent);
      document.addEventListener("contextmenu", prevent);

      return () => {
        document.removeEventListener("copy", prevent);
        document.removeEventListener("cut", prevent);
        document.removeEventListener("paste", prevent);
        document.removeEventListener("contextmenu", prevent);
      };
    }, [examActive]);
    
    useEffect(() => {
      document.documentElement.style.height = "auto";
      document.body.style.height = "auto";
      document.body.style.overflowY = "auto";
    }, []);    
    const loadResult = async () => {
  try {
    setExam(null);
    setExamActive(false);
    setCompleted(true);

    const endpoint =
      parentMode === "homework"
        ? `/api/student/homework-writing-report?student_id=${studentId}`
        : `/api/exams/writing/result?student_id=${studentId}`;

    const res = await fetch(`${API_BASE}${endpoint}`);

    if (await isWaitingForMarks(res)) {
      setResult(null);
      setSubmitProblem("pending");
      return;
    }

    if (res.status === 404) {
      setResult(null);
      return;
    }

    if (!res.ok) throw new Error("Failed to load writing result");

    const data = await res.json();
    setResult(data);

  } catch (err) {
    console.error(err);
    setResult(null);
  }
}; 
    const startHomeworkWriting = async () => {
  try {
    if (!studentId) {
      console.error("❌ studentId missing");
      return;
    }

    const res = await fetch(
      `${API_BASE}/api/student/start-homework-writing?student_id=${studentId}`,
      { method: "POST" }
    );

    if (!res.ok) {
      const errText = await res.text();
      console.error("❌ API failed:", errText);
      return;
    }

    const meta = await res.json();

    console.log("🟣 START HOMEWORK WRITING:", meta);

    if (meta.completed === true) {
      setCompleted(true);
      setLoading(false);
      await loadResult();
      onExamFinish?.();
      return;
    }

    if (!meta.homework_id) {
      console.error("❌ Missing homework_id:", meta);
      return;
    }

    setTimeLeft(meta.remaining_time);

    const examRes = await fetch(
      `${API_BASE}/api/student/homework-writing-content/${meta.homework_id}?student_id=${studentId}`
    );

    const examData = await examRes.json();

    setExam(examData.exam);
    setExamActive(true);

    onExamStart?.();

  } catch (err) {
    console.error("❌ startHomeworkWriting error:", err);
  }
};
  
    const startExam = async () => {
      console.log("🟢 startExam() called");
  
      try {
        const res = await fetch(
          `${API_BASE}/api/student/start-naplan-writing-exam?student_id=${studentId}`,
          { method: "POST" }
        );
  
        const data = await res.json();
        console.log("🟢 start-writing-exam response:", data);
  
      } catch (err) {
        console.error("❌ Failed to start writing exam:", err);
      }
    };
  
    /* -----------------------------------------------------------
       STEP 2 — Load current writing exam session
    ----------------------------------------------------------- */
    const loadExam = async () => {
      console.log("🟡 loadExam() called");
  
      try {
        const res = await fetch(
          `${API_BASE}/api/exams/naplan-writing/current?student_id=${studentId}`
        );
  
        console.log("🟡 writing/current status:", res.status);
  
        if (!res.ok) {
          console.error("❌ writing/current not OK");
          throw new Error("Failed to load writing exam");
        }
  
        const data = await res.json();
        console.log("🟡 writing/current response:", data);
        console.log("🟡 typeof completed:", typeof data.completed);
  
        // 🔴 COMPLETED PATH
        if (data.completed === true) {
          console.log("🔴 Exam already completed → loading result");
        
          setCompleted(true);
          await loadResult();
        
          if (typeof onExamFinish === "function") {
            onExamFinish();
          }
        
          return;
        }
  
  
        // 🟢 ACTIVE PATH
        console.log("🟢 Exam is active → rendering exam UI");
  
        setExam(data.exam);
        setTimeLeft(data.remaining_seconds);
        setExamActive(true);  
        if (typeof onExamStart === "function") {
          console.log("🟢 Calling onExamStart()");
          onExamStart();
        } else {
          console.warn("⚠️ onExamStart is NOT a function");
        }
  
      } catch (err) {
        console.error("❌ loadExam error:", err);
      } finally {
        setLoading(false);
      }
    };
    useEffect(() => {
  if (loading || completed || submitting) return;

  // ⏱️ time up always wins
  if (timeLeft <= 0) return;

  // ⏸️ pause timer while confirm modal is open
  if (showConfirmFinish) return;

  const timer = setInterval(() => {
    setTimeLeft(t => Math.max(0, t - 1));
  }, 1000);

  return () => clearInterval(timer);
}, [timeLeft, loading, completed, submitting, showConfirmFinish]);
    
    
    useEffect(() => {
  if (
    examActive &&
    timeLeft === 0 &&
    !completed &&
    !submitting &&
    !submitProblem
  ) {
    setShowConfirmFinish(false); // 👈 close modal
    finishExam();
  }
}, [timeLeft, examActive, completed, submitting, submitProblem]);

    
    
    /* -----------------------------------------------------------
       ON MOUNT: Start exam → Load exam
    ----------------------------------------------------------- */
    useEffect(() => {
  console.log("🔵 WritingComponent mounted");

  if (completed || result) {
    console.log("🟢 Already in report mode. Skip init.");
    setLoading(false);
    return;
  }

  const init = async () => {
    try {
      if (
        !parentMode?.startsWith("report") &&
        (await submitLeftoverAnswers(studentId, finishUrl))
      ) {
        setCompleted(true);
        await loadResult();
        onExamFinish?.();
        return;
      }

      // 🔴 HOMEWORK FLOW
      // Report mode
      if (parentMode?.startsWith("report")) {
          await loadResult();
          setLoading(false);
          return;
      }

      // Homework mode
      if (parentMode === "homework") {
          await startHomeworkWriting();
          return;
      }

      // Active exam mode
      if (parentMode === "exam") {
          await startExam();
          await loadExam();
          return;
      }

      const res = await fetch(
        `${API_BASE}/api/exams/naplan-writing/current?student_id=${studentId}`
      );

      if (res.status === 200) {
        const data = await res.json();

        if (data.completed === true) {
          setCompleted(true);
          await loadResult();
          onExamFinish?.();
          return;
        }

        if (data.exam) {
          setExam(data.exam);
          setTimeLeft(data.remaining_seconds);
          setExamActive(true);
          onExamStart?.();
          return;
        }
      }

      

      /* Normal Active Exams mode */
      console.log("🟢 No active exam → starting new exam");

      if (variant !== "homework") {
        await startExam();
      }

      const retryRes = await fetch(
        `${API_BASE}/api/exams/naplan-writing/current?student_id=${studentId}`
      );

      if (retryRes.status === 200) {
        const retryData = await retryRes.json();

        if (retryData.exam) {
          setExam(retryData.exam);
          setTimeLeft(retryData.remaining_seconds);
          setExamActive(true);
          onExamStart?.();
          return;
        }
      }

    } catch (err) {
      console.error("❌ init error:", err);
    } finally {
      setLoading(false);
    }
  };
  console.log("parentMode =", parentMode);
  console.log("variant =", variant);

  init();
}, [studentId, parentMode, variant]);

    
  
    /* -----------------------------------------------------------
       SUBMIT WRITING ANSWER
    ----------------------------------------------------------- */
    const finishExam = async () => {
      if (submitting) return; // safety guard
    
      console.log("🟣 finishExam() called");
      console.log("parentMode:", parentMode);
      console.log("variant:", variant);
      setSubmitting(true); // 🔒 LOCK UI IMMEDIATELY
    
      const outcome = await submitWriting(finishUrl, submission);

      if (outcome === "failed") {
        // An essay that was never saved exists only on this page, so stay here.
        setSubmitProblem((problem) => problem || "failed");
        setSubmitting(false);
        return;
      }

      clearSavedAnswers(studentId, finishUrl);
      setSubmitProblem(outcome === "pending" ? "pending" : null);
      setCompleted(true);
      setExamActive(false);
      if (outcome === "marked") {
        await loadResult();
      }
      setSubmitting(false);

      if (typeof onExamFinish === "function") {
        onExamFinish();
      }
    };
    
    /* -----------------------------------------------------------
       HELPERS
    ----------------------------------------------------------- */
    const formatTime = (sec) => {
      const m = String(Math.floor(sec / 60)).padStart(2, "0");
      const s = String(sec % 60).padStart(2, "0");
      return `${m}:${s}`;
    };
    const editor = useEditor({
      extensions: [
        StarterKit,
        CustomTextStyle,
        Underline,
        TextAlign.configure({
          types: ["heading", "paragraph"],
        }),
      ],
      content: "",
      editable: !submitting,
      
      
      editorProps: {
        attributes: {
          class: "student-writing-editor",
        },

        //handlePaste(view, event) {
        //  event.preventDefault();
        //  return true;
        //},
      },


      onUpdate: ({ editor }) => {
        setAnswerText(editor.getHTML());
      },
    });
    // Put back an essay that was being written before the page was closed.
    useEffect(() => {
      if (!examActive || !editor) return;
      const saved = getSavedAnswers(studentId, finishUrl, exam?.question_text);
      if (!saved) return;
      editor.commands.setContent(saved);
      setAnswerText(saved);
    }, [examActive, editor, exam, studentId, finishUrl]);

    /* -----------------------------------------------------------
       LOADING STATE
    ----------------------------------------------------------- */
    if (loading) {
      return <div className="loading-screen">Loading writing exam…</div>;
    }
  
    if (!exam && !completed) {
      return <div className="loading-screen">Preparing writing exam…</div>;
    }

  
    /* -----------------------------------------------------------
       COMPLETED VIEW
    ----------------------------------------------------------- */
    if (submitProblem === "pending") {
      return (
        <WritingSubmitNotice
          status="pending"
          busy={submitting}
          onRetry={finishExam}
          onBack={onBackToDashboard}
        />
      );
    }

    if (completed && !result) {
      return (
        <div className="empty-state">
          <button
            className="back-dashboard-button"
            onClick={onBackToDashboard}
          >
            ← Back
          </button>

          <h3>No reports available yet</h3>

          <p>
            You haven’t attempted any exams yet.
            <br />
            Complete an exam to see your performance here.
          </p>
        </div>
      );
    }
    if (completed && result) {
    const evalData = result.evaluation;
    const attemptId = result?.attempt_id || selectedAttempt;

    console.log(
      "ANSWER TEXT:",
      result.answer_text
    );

    return (
    <div
  style={{
    position: "fixed",
    inset: 0,
    overflowY: "auto",
    background: "#f9fafb"
  }}
>
  <div
  style={{
    display: "flex",
    justifyContent: "flex-end",
    padding: "24px 24px 0 24px"
  }}
>
  <button
    onClick={onBackToDashboard}
    style={{
      padding: "10px 18px",
      background: "#0d8ecf",
      color: "#fff",
      border: "none",
      borderRadius: "6px",
      cursor: "pointer",
      fontWeight: "600"
    }}
  >
    ← Back to Dashboard
  </button>
</div>
  <div
    style={{
      maxWidth: "900px",
      margin: "0 auto",
      padding: "24px",
      boxSizing: "border-box"
    }}
  >
    <h1>Writing Report</h1>

    <select
      value={selectedAttempt || ""}
      onChange={(e) => {
        const id = e.target.value;
        setSelectedAttempt(id);

        if (id) {
          loadResultByAttempt(id);
        }
      }}
      style={{
        padding: "8px",
        marginBottom: "16px",
        borderRadius: "6px"
      }}
    >
      {history.map(item => (
        <option key={item.attempt_id} value={item.attempt_id}>
          {new Date(item.date).toLocaleString("en-US", {
            year: "numeric",
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            hour12: true
          })} — Score: {essayMark(item.score, item)}
        </option>
      ))}
    </select>

    <p>
      <strong>
        {hasOfficialCriteria(evalData) ? "NAPLAN level (a guide only):" : "Naplan Readiness:"}
      </strong>{" "}
      <span className="status">
        {result.selective_readiness_band}
      </span>
    </p>

    <div style={{ marginTop: "12px" }}>
      <button
        disabled={!attemptId}
        onClick={() => {
          console.log(
            "👉 navigating to:",
            `/writing-review/${attemptId}?variant=${variant}`
          );
          navigate(`/writing-review/${attemptId}?variant=${variant}`);
        }}
        style={{
          backgroundColor: "#2E7D32",
          color: "white",
          padding: "10px 14px",
          borderRadius: "8px",
          border: "none",
          cursor: "pointer",
          fontWeight: 600
        }}
      >
        Review Your Writing
      </button>
    </div>

    <p className="scale-note">
      {hasOfficialCriteria(evalData)
        ? `Marked with the 10 official NAPLAN criteria for ${evalData.text_type} writing (${essayMaximum(evalData)} marks total).`
        : "Scoring is based on Naplan criteria (25 marks total)."}
    </p>

    <div className="score-bar">
      <span>
        Writing Score: {essayMark(result.score, evalData)}
      </span>

      <div className="score-progress">
        <div
          className="score-progress-fill"
          style={{ width: `${essayPercent(result.score, evalData)}%` }}
        />
      </div>
    </div>

    <p className="advisory-text">{result.advisory}</p>
    <div style={{ marginTop: "24px" }}>
  <h2>Your Writing</h2>

  <div
    style={{
      background: "#ffffff",
      padding: "16px",
      borderRadius: "8px",
      border: "1px solid #e5e7eb",
      whiteSpace: "pre-wrap",
      lineHeight: "1.6",
      marginTop: "8px"
    }}
  >
    <div
      dangerouslySetInnerHTML={{ __html: result.answer_text }}
    />
  </div>
</div>
    {evalData && (
      <div className="ai-report">
        <h2>Category Evaluation</h2>

        {essayCategories(evalData).map((category) => (
          <section key={category.key}>
            <h3>{category.label}</h3>

            <p>{category.mark}</p>

            <p className="section-label">Strengths</p>

            <EssayComments comments={category.strengths} />

            <p className="section-label">Improvements Needed</p>

            <EssayComments comments={category.improvements} />
          </section>
        ))}

        <h2>Teacher Feedback</h2>
        <p>{evalData.teacher_feedback}</p>
      </div>
    )}
  </div>
</div>
  );
}

  
  
    /* -----------------------------------------------------------
       MAIN RENDER
    ----------------------------------------------------------- */
    console.log("🧠 Rendering ACTIVE writing exam");
  
    return (
  <div className="writing-layout">

    {/* LEFT PANEL */}
    <div className="writing-left">

      <div className="writing-header">
        <div className="timer">
          Time Left: {formatTime(timeLeft)}
        </div>
      </div>

      <div className="writing-question-box">
        <div
          className="prompt-header"
          onClick={() => setShowPrompt(!showPrompt)}
        >
          <span>Writing Prompt</span>
          <span>{showPrompt ? "▼ Hide" : "▶ Show"}</span>
        </div>

        {showPrompt && (
          <div className="writing-text">

            {parsedPrompt.title && (
              <h2 className="writing-title">
                {parsedPrompt.title}
              </h2>
            )}

            {parsedPrompt.task && (
              <p className="writing-task">
                {parsedPrompt.task}
              </p>
            )}

            {/* ✅ KEEP THIS (you removed it by mistake) */}
            {parsedPrompt.statement && (
              <blockquote className="writing-statement">
                {parsedPrompt.statement}
              </blockquote>
            )}

            {parsedPrompt.instructions && (
              <p className="writing-instructions">
                {parsedPrompt.instructions}
              </p>
            )}

            {parsedPrompt.opening_sentence && (
              <p className="opening-sentence">
                <em>{parsedPrompt.opening_sentence}</em>
              </p>
            )}

            {parsedPrompt.guidelines && (
              <ul className="writing-guidelines">
                {parsedPrompt.guidelines
                  .split("\n")
                  .map((line, idx) => (
                    <li key={idx}>{line}</li>
                  ))}
              </ul>
            )}

          </div>
        )}
      </div>

    </div>

    {/* RIGHT PANEL */}
    <div className="writing-right">

      <div
        className="editor-wrapper"
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          minHeight: 0,
          height: "calc(100vh - 140px)",
          overflow: "hidden"
        }}
      >

        {/* TOOLBAR */}
        <div className="toolbar">
          {/* UNDO */}
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              editor?.chain().focus().undo().run();
            }}
            disabled={!editor?.can().undo()}
          >
            <Undo2 size={16} />
          </button>

          {/* REDO */}
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              editor?.chain().focus().redo().run();
            }}
            disabled={!editor?.can().redo()}
          >
            <Redo2 size={16} />
          </button>

          <div className="toolbar-divider" />
          {/* FONT SIZE */}
          <select
            onChange={(e) =>
              editor?.chain().focus().setMark("textStyle", {
                fontSize: e.target.value,
              }).run()
            }
            defaultValue=""
          >
            <option value="">Font Sizes</option>
             <option value="14px">14pt</option>
            <option value="16px">16pt</option>
            <option value="18px">18pt</option>
            <option value="20px">20pt</option>
            <option value="22px">22pt</option>
            <option value="24px">24pt</option>
            <option value="26px">26pt</option>
            <option value="28px">28pt</option>
            <option value="36px">36pt</option>
            <option value="48px">48pt</option>
          </select>

          <div className="toolbar-divider" />

          {/* BOLD */}
          <button
            type="button"
            className={editor?.isActive("bold") ? "active" : ""}
            onClick={(e) => {
              e.preventDefault();
              editor?.chain().focus().toggleBold().run();
            }}
          >
            <Bold size={16} />
          </button>

          {/* ITALIC */}
          <button
            type="button"
            className={editor?.isActive("italic") ? "active" : ""}
            onClick={(e) => {
              e.preventDefault();
              editor?.chain().focus().toggleItalic().run();
            }}
          >
            <Italic size={16} />
          </button>
          {/* UNDERLINE */}
          <button
            type="button"
            className={editor?.isActive("underline") ? "active" : ""}
            onClick={(e) => {
              e.preventDefault();
              editor?.chain().focus().toggleUnderline().run();
            }}
          >
            <UnderlineIcon size={16} />
          </button>

          <div className="toolbar-divider" />

          {/* ALIGN */}
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              editor?.chain().focus().setTextAlign("left").run();
            }}
          >
            <AlignLeft size={16} />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              editor?.chain().focus().setTextAlign("center").run();
            }}
          >
            <AlignCenter size={16} />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              editor?.chain().focus().setTextAlign("right").run();
            }}
          >
            <AlignRight size={16} />
          </button>

          <div className="toolbar-divider" />

          {/* LIST */}
          <button
            type="button"
            className={editor?.isActive("bulletList") ? "active" : ""}
            onClick={(e) => {
              e.preventDefault();
              editor?.chain().focus().toggleBulletList().run();
            }}
          >
            <List size={16} />
          </button>
          {/* NUMBERED LIST */}
          <button
            type="button"
            className={editor?.isActive("orderedList") ? "active" : ""}
            onClick={(e) => {
              e.preventDefault();
              editor?.chain().focus().toggleOrderedList().run();
            }}
          >
            <ListOrdered size={16} />
          </button>

        </div>

          {/* EDITOR */}
          {editor && (
            <div className="student-writing-scroll">
              <EditorContent
                editor={editor}
                spellCheck={false}
              />
            </div>
          )}

        </div>

        <button
  className="submit-writing-btn"
  onClick={() => setShowConfirmFinish(true)}
  disabled={submitting}
  style={{
    width: "100%",
    height: "42px",
    marginTop: "12px",
    marginBottom: "0",
    flexShrink: 0,

    background: "#4a90e2",
    color: "#fff",
    border: "none",
    borderRadius: "4px",

    cursor: "pointer",
    fontSize: "14px",
    fontWeight: "500",

    display: "block",
    position: "relative",
    zIndex: 10
  }}
>
  Submit Writing
</button>

    </div>

    {/* ✅ KEEP PROCESSING OVERLAY */}
    {submitting && (
      <div className="processing-overlay">
        <div className="spinner" />
        <p>Evaluating your writing. Please wait…</p>
      </div>
    )}

    {submitProblem === "failed" && !submitting && (
      <WritingSubmitNotice status="failed" onRetry={finishExam} />
    )}

    {/* ✅ KEEP CONFIRM MODAL */}
    {showConfirmFinish && (
      <div className="confirm-overlay">
        <div className="confirm-modal">
          <h3>Submit Writing?</h3>
          <p>
            Are you sure you want to submit your writing?
            <br />
            You won’t be able to edit it after submission.
          </p>

          <div className="confirm-actions">
            <button
              className="btn cancel"
              onClick={() => setShowConfirmFinish(false)}
            >
              Cancel
            </button>

            <button
              className="btn confirm"
              onClick={() => {
                setShowConfirmFinish(false);
                finishExam();
              }}
            >
              Yes, Submit Writing
            </button>
          </div>
        </div>
      </div>
    )}

  </div>
);
}
