import React, { useState } from "react";
import "./CumulativeReport.css";
import { formatCentreDate } from "../centreDates";
import { essayMark, essayPercent } from "../essayMarks";

/**
 * CumulativeReport
 * ----------------
 * Topic-level cumulative progress report
 * for a single student, exam and topic.
 *
 * Backend data structure remains unchanged.
 */
export default function CumulativeReport({ data }) {
  const [chartMetric, setChartMetric] = useState("percentage");

  if (!data) return null;

  const {
    student_id,
    student_name,
    exam,
    topic,
    attempts = [],
    summary,
  } = data;

  const topicLabel = topic?.label ?? "Unknown topic";
  const isWriting = ["writing", "naplan_writing"].includes(exam?.toLowerCase());

  if (attempts.length === 0) {
    return (
      <div className="cumulative-report">
        <div className="empty-report">
          <p>No data available for this topic.</p>
        </div>
      </div>
    );
  }

  const latestAttempt = attempts[attempts.length - 1];

  // Essays can be out of different totals, so they are compared as percentages.
  const percentOf = (attempt) =>
    isWriting ? essayPercent(attempt.score, attempt) : Number(attempt.score) || 0;
  const bestAttempt = attempts.reduce((best, attempt) =>
    percentOf(attempt) > percentOf(best) ? attempt : best
  );
  const bestScore = percentOf(bestAttempt);
  const scoreChange = isWriting ? summary?.accuracy_change : summary?.score_change;

  const narrative = buildProgressNarrative(
    summary && {
      ...summary,
      first_attempt_score: isWriting
        ? summary.first_attempt_accuracy
        : summary.first_attempt_score,
      latest_attempt_score: isWriting
        ? summary.latest_attempt_accuracy
        : summary.latest_attempt_score,
      score_change: scoreChange,
    },
    attempts.length
  );
  const insight = buildInsight(summary, attempts);
  const performance = getPerformanceLabel(percentOf(latestAttempt));

  return (
    <div className="cumulative-report">

      {/* =====================================================
          HEADER
      ===================================================== */}
      <div className="report-top-header">
        <div>
          <h1>Topic Progress Report</h1>

          <p>
            Track student improvement for a specific topic over multiple
            attempts.
          </p>
        </div>

        
      </div>

      {/* =====================================================
          FILTER / CONTEXT BAR
      ===================================================== */}
      

      {/* =====================================================
          KPI CARDS
      ===================================================== */}
      {summary && (
        <div className="kpi-grid">

          <KpiCard
            type="latest"
            label="Latest Score"
            value={
              isWriting
                ? essayMark(summary.latest_attempt_score, latestAttempt)
                : `${summary.latest_attempt_score}%`
            }
            secondary={
              isWriting
                ? `${summary.latest_attempt_accuracy}%`
                : `${latestAttempt?.correct_answers ?? 0} / ${
                    totalQuestions(latestAttempt)
                  } correct`
            }
            date={formatDate(latestAttempt?.date)}
          />

          <KpiCard
            type="starting"
            label="Starting Score"
            value={
              isWriting
                ? essayMark(summary.first_attempt_score, attempts[0])
                : `${summary.first_attempt_score}%`
            }
            secondary={
              isWriting
                ? `${summary.first_attempt_accuracy}%`
                : `${attempts[0]?.correct_answers ?? 0} / ${
                    totalQuestions(attempts[0])
                  } correct`
            }
            date={formatDate(attempts[0]?.date)}
          />

          <KpiCard
            type="improvement"
            label="Improvement"
            value={`${scoreChange > 0 ? "+" : ""}${scoreChange}%`}
            secondary="Percentage Points"
            badge={capitalize(summary.trend)}
          />

          <KpiCard
            type="attempts"
            label="Attempts Analysed"
            value={attempts.length}
            secondary={getAttemptDateRange(attempts)}
          />

        </div>
      )}

      {/* =====================================================
          PROGRESS OVER TIME
      ===================================================== */}
      <section className="report-section chart-section">

        <div className="section-heading">
          <div>
            <h2>Progress Over Time</h2>
            <p>
              Score percentage over time based on the total marks of
              each attempt.
            </p>
          </div>

          <div className="chart-metric-toggle">
            <button
              type="button"
              className={chartMetric === "percentage" ? "active" : ""}
              onClick={() => setChartMetric("percentage")}
              aria-pressed={chartMetric === "percentage"}
            >
              Percentage
            </button>

            <button
              type="button"
              className={chartMetric === "accuracy" ? "active" : ""}
              onClick={() => setChartMetric("accuracy")}
              aria-pressed={chartMetric === "accuracy"}
            >
              Accuracy
            </button>
          </div>
        </div>

        <ProgressChart
          attempts={attempts}
          isWriting={isWriting}
          chartMetric={chartMetric}
        />

      </section>

      {/* =====================================================
          PROGRESS SUMMARY
      ===================================================== */}
      {summary && (
        <section className="progress-summary-section">

          <div className="summary-left">

            <div className="summary-title-row">
              <div className="summary-icon">↗</div>

              <div>
                <h2>Progress Summary</h2>

                <span className="trend-badge">
                  ↗ {capitalize(summary.trend)}
                </span>
              </div>
            </div>

            {narrative && (
              <p className="summary-narrative">
                {narrative}
              </p>
            )}

          </div>

          <div className="summary-divider" />

          <div className="summary-metrics-grid">

            <Metric
              label="Start Score"
              value={
                isWriting
                  ? essayMark(summary.first_attempt_score, attempts[0])
                  : `${summary.first_attempt_score}%`
              }
              secondary={
                isWriting
                  ? `${summary.first_attempt_accuracy}%`
                  : `${attempts[0]?.correct_answers ?? 0} / ${
                      totalQuestions(attempts[0])
                    }`
              }
            />

            <Metric
              label="Latest Score"
              value={
                isWriting
                  ? essayMark(summary.latest_attempt_score, latestAttempt)
                  : `${summary.latest_attempt_score}%`
              }
              secondary={
                isWriting
                  ? `${summary.latest_attempt_accuracy}%`
                  : `${latestAttempt?.correct_answers ?? 0} / ${
                      totalQuestions(latestAttempt)
                    }`
              }
            />

            <Metric
              label="Score Change"
              value={`${scoreChange > 0 ? "+" : ""}${scoreChange}%`}
              secondary="points"
              positive={scoreChange > 0}
            />

            <Metric
              label="Best Score"
              value={
                isWriting
                  ? essayMark(bestAttempt.score, bestAttempt)
                  : `${bestScore}%`
              }
            />

            <Metric
              label={isWriting ? "Start Percentage" : "Start Accuracy"}
              value={`${summary.first_attempt_accuracy}%`}
            />

            <Metric
              label={isWriting ? "Latest Percentage" : "Latest Accuracy"}
              value={`${summary.latest_attempt_accuracy}%`}
            />

            <Metric
              label={isWriting ? "Percentage Change" : "Accuracy Change"}
              value={`${summary.accuracy_change > 0 ? "+" : ""}${
                summary.accuracy_change
              }%`}
              secondary="points"
              positive={summary.accuracy_change > 0}
            />

            <Metric
              label="Trend"
              value={capitalize(summary.trend)}
            />

          </div>

        </section>
      )}

      {/* =====================================================
          INSIGHT
      ===================================================== */}
      <section className="insight-card">

        <div className="insight-icon">♧</div>

        <div>
          <strong>Insight</strong>

          <p>{insight}</p>
        </div>

      </section>

      {/* =====================================================
          ATTEMPT BREAKDOWN
      ===================================================== */}
      <section className="report-section attempt-section">

        <div className="section-heading">
          <div>
            <h2>Attempt Breakdown</h2>
            <p>
              Detailed performance across each attempt.
            </p>
          </div>
        </div>

        <div className="table-wrapper">

          <table className="attempt-table">

            <thead>
              <tr>
                <th>#</th>
                <th>Date</th>
                <th>{isWriting ? "Writing Score" : "Score (%)"}</th>
                <th>
                  {isWriting ? "Score (%)" : "Score (Correct / Total)"}
                </th>
                <th>{isWriting ? "Percentage (%)" : "Accuracy (%)"}</th>
                <th>Performance</th>
              </tr>
            </thead>

            <tbody>

              {attempts.map((attempt, index) => {

                const performanceLabel = getPerformanceLabel(
                  percentOf(attempt)
                );

                return (
                  <tr key={`${attempt.date}-${index}`}>

                    <td>{index + 1}</td>

                    <td>
                      {formatDate(attempt.date)}
                    </td>

                    <td>
                      <div className="score-cell">
                        <span>
                          {isWriting
                            ? essayMark(attempt.score, attempt)
                            : `${attempt.score}%`}
                        </span>

                        <div className="mini-progress">
                          <div
                            className="mini-progress-fill"
                            style={{
                              width: `${
                                Math.min(
                                  Number(
                                    isWriting
                                      ? attempt.accuracy
                                      : attempt.score
                                  ) || 0,
                                  100
                                )
                              }%`,
                            }}
                          />
                        </div>
                      </div>
                    </td>

                    <td>
                      {isWriting
                        ? `${attempt.accuracy}%`
                        : `${attempt.correct_answers} / ${totalQuestions(attempt)}`}
                    </td>

                    <td>
                      <div className="score-cell">
                        <span>{attempt.accuracy}%</span>

                        <div className="mini-progress">
                          <div
                            className="mini-progress-fill"
                            style={{
                              width: `${Math.min(
                                Number(attempt.accuracy) || 0,
                                100
                              )}%`,
                            }}
                          />
                        </div>
                      </div>
                    </td>

                    <td>
                      <span
                        className={`performance-badge ${getPerformanceClass(
                          performanceLabel
                        )}`}
                      >
                        {performanceLabel}
                      </span>
                    </td>

                  </tr>
                );
              })}

            </tbody>

          </table>

        </div>

      </section>

      {/* =====================================================
          RECOMMENDATIONS
      ===================================================== */}
      <section className="recommendations-card">

        <div className="recommendation-item">
          <div className="recommendation-icon">◎</div>

          <div>
            <strong>Review fundamentals</strong>

            <p>
              Review the fundamental concepts related to{" "}
              {topicLabel.toLowerCase()}.
            </p>
          </div>
        </div>

        <div className="recommendation-item">
          <div className="recommendation-icon">▱</div>

          <div>
            <strong>Practice regularly</strong>

            <p>
              Continue practicing easy-to-medium questions to
              build accuracy.
            </p>
          </div>
        </div>

        <div className="recommendation-item">
          <div className="recommendation-icon">▥</div>

          <div>
            <strong>Increase difficulty</strong>

            <p>
              Gradually introduce more challenging questions as
              performance improves.
            </p>
          </div>
        </div>

        <div className="recommendation-item">
          <div className="recommendation-icon">◷</div>

          <div>
            <strong>Improve consistency</strong>

            <p>
              Use timed practice sets to improve speed and
              consistency.
            </p>
          </div>
        </div>

      </section>

      <div className="report-footer">
        All percentages are based on the total marks of each attempt.
        Scores are normalized for comparison across attempts.
      </div>

    </div>
  );
}


/* ============================================================
   KPI CARD
============================================================ */

function KpiCard({
  type,
  label,
  value,
  secondary,
  date,
  badge,
}) {
  return (
    <div className={`kpi-card kpi-${type}`}>

      <div className="kpi-icon">
        {type === "latest" && "↗"}
        {type === "starting" && "◎"}
        {type === "improvement" && "↗"}
        {type === "attempts" && "▣"}
      </div>

      <div className="kpi-content">

        <span className="kpi-label">
          {label}
        </span>

        <strong className="kpi-value">
          {value}
        </strong>

        {secondary && (
          <span className="kpi-secondary">
            {secondary}
          </span>
        )}

        {date && (
          <span className="kpi-date">
            {date}
          </span>
        )}

        {badge && (
          <span className="kpi-badge">
            ↗ {badge}
          </span>
        )}

      </div>

    </div>
  );
}


/* ============================================================
   REPORT FILTER
============================================================ */

function ReportFilter({ label, value }) {
  return (
    <div className="report-filter">

      <span className="filter-label">
        {label}
      </span>

      <div className="filter-value">
        {value}
      </div>

    </div>
  );
}


/* ============================================================
   METRIC
============================================================ */

function Metric({
  label,
  value,
  secondary,
  positive,
}) {
  return (
    <div className="summary-metric">

      <span className="metric-label">
        {label}
      </span>

      <strong
        className={`metric-value ${
          positive ? "metric-positive" : ""
        }`}
      >
        {value}
      </strong>

      {secondary && (
        <span className="metric-secondary">
          {secondary}
        </span>
      )}

    </div>
  );
}


/* ============================================================
   PROGRESS CHART
============================================================ */

function ProgressChart({ attempts, isWriting, chartMetric }) {

  const width = 900;
  const height = 320;

  const paddingLeft = 60;
  const paddingRight = 40;
  const paddingTop = 30;
  const paddingBottom = 60;

  const chartWidth =
    width - paddingLeft - paddingRight;

  const chartHeight =
    height - paddingTop - paddingBottom;

  const maxY = 100;

  const getX = (index) => {

    if (attempts.length === 1) {
      return paddingLeft + chartWidth / 2;
    }

    return (
      paddingLeft +
      (index / (attempts.length - 1)) * chartWidth
    );
  };

  const getY = (value) => {

    const numericValue =
      Number(value) || 0;

    return (
      paddingTop +
      chartHeight -
      (numericValue / maxY) * chartHeight
    );
  };

  const getMetricValue = (attempt) => {
    if (chartMetric === "accuracy") {
      return Number(attempt.accuracy) || 0;
    }

    const score = Number(attempt.score) || 0;
    return isWriting ? essayPercent(score, attempt) : score;
  };

  const metricPoints = attempts
    .map((attempt, index) => {
      return `${getX(index)},${getY(getMetricValue(attempt))}`;
    })
    .join(" ");

  return (
    <div className="progress-chart-wrapper">

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="progress-chart"
        preserveAspectRatio="none"
      >

        {/* GRID LINES */}

        {[0, 20, 40, 60, 80, 100].map(
          (value) => {

            const y = getY(value);

            return (
              <g key={value}>

                <line
                  x1={paddingLeft}
                  y1={y}
                  x2={width - paddingRight}
                  y2={y}
                  className="chart-grid-line"
                />

                <text
                  x={paddingLeft - 12}
                  y={y + 4}
                  textAnchor="end"
                  className="chart-axis-label"
                >
                  {value}%
                </text>

              </g>
            );
          }
        )}

        {/* SELECTED METRIC LINE */}

        {attempts.length > 1 && (
          <polyline
            points={metricPoints}
            className={
              chartMetric === "accuracy"
                ? "accuracy-line"
                : "score-line"
            }
          />
        )}

        {/* DATA POINTS */}

        {attempts.map((attempt, index) => {

          const x = getX(index);
          const metricValue = getMetricValue(attempt);
          const metricY = getY(metricValue);

          return (
            <g key={`metric-${index}`}>

              <circle
                cx={x}
                cy={metricY}
                r="5"
                className={
                  chartMetric === "accuracy"
                    ? "accuracy-point"
                    : "score-point"
                }
              />

              <text
                x={x}
                y={metricY - 16}
                textAnchor="middle"
                className="chart-value-label"
              >
                {metricValue}%
              </text>

              <text
                x={x}
                y={metricY - 3}
                textAnchor="middle"
                className="chart-correct-label"
              >
                {isWriting
                  ? `(${essayMark(attempt.score, attempt)})`
                  : `(${attempt.correct_answers} / ${totalQuestions(attempt)})`}
              </text>

            </g>
          );
        })}

        {/* X AXIS DATES */}

        {attempts.map((attempt, index) => {

          return (
            <text
              key={`date-${index}`}
              x={getX(index)}
              y={height - 22}
              textAnchor="middle"
              className="chart-date-label"
            >
              {formatDate(attempt.date)}
            </text>
          );
        })}

      </svg>

    </div>
  );
}


/* ============================================================
   HELPERS
============================================================ */

function formatDate(date) {

  if (!date) return "";

  return formatCentreDate(
    date,
    undefined,
    {
      day: "numeric",
      month: "short",
      year: "numeric",
    }
  );
}


function getAttemptDateRange(attempts) {

  if (!attempts.length) {
    return "No attempts";
  }

  const first = formatDate(attempts[0].date);
  const last = formatDate(
    attempts[attempts.length - 1].date
  );

  if (first === last) {
    return first;
  }

  return `${first} – ${last}`;
}


function capitalize(value) {

  if (!value) return "";

  return (
    value.charAt(0).toUpperCase() +
    value.slice(1)
  );
}


function getPerformanceLabel(score) {

  const numericScore =
    Number(score) || 0;

  if (numericScore < 30) {
    return "Needs Support";
  }

  if (numericScore < 60) {
    return "Developing";
  }

  if (numericScore < 80) {
    return "Proficient";
  }

  return "Strong";
}


function getPerformanceClass(label) {

  return label
    .toLowerCase()
    .replace(/\s+/g, "-");
}


function buildProgressNarrative(
  summary,
  attemptsCount
) {

  if (!summary || attemptsCount < 2) {
    return null;
  }

  const {
    first_attempt_score,
    latest_attempt_score,
    score_change,
    trend,
  } = summary;

  const direction =
    trend === "improving"
      ? "improvement"
      : trend === "declining"
      ? "decline"
      : "stable performance";

  return (
    `The student's score changed from ${
      first_attempt_score
    }% to ${
      latest_attempt_score
    }% across ${
      attemptsCount
    } attempts. Overall ${
      direction
    } of ${
      Math.abs(score_change)
    } percentage points was observed.`
  );
}


// Older server versions send only the number of questions in the attempt.
function totalQuestions(attempt) {
  return (
    attempt?.total_questions ??
    attempt?.total_topic_questions ??
    attempt?.questions_attempted ??
    0
  );
}


function buildInsight(summary, attempts) {

  if (!summary || !attempts.length) {
    return "Continue practicing this topic and review areas where errors occur.";
  }

  if (summary.trend === "improving") {

    return (
      "Great progress! Focus on consistent practice to convert " +
      "improving accuracy into stronger scores."
    );
  }

  if (summary.trend === "declining") {

    return (
      "Performance has declined across recent attempts. " +
      "Review fundamental concepts and focus on the questions " +
      "where errors are occurring."
    );
  }

  return (
    "Performance is relatively stable. Additional targeted " +
    "practice may help move the student's score to the next level."
  );
}