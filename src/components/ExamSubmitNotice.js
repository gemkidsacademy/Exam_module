import { useSyncExternalStore } from "react";
import { getFailedSubmit, subscribeToFailedSubmit } from "../examDrafts";
import "./ExamPage.css";

// Shown over any exam when its answers did not reach the server.
export default function ExamSubmitNotice() {
  const retry = useSyncExternalStore(subscribeToFailedSubmit, getFailedSubmit);
  if (!retry) return null;

  // Above the "Submitting your exam" screen, which some exams leave open.
  return (
    <div className="confirm-overlay" style={{ zIndex: 1000000 }}>
      <div className="confirm-modal" role="alert">
        <h3>Your answers were not submitted</h3>
        <p>
          Please check your internet connection and try again. Your answers are
          kept on this device.
        </p>
        <div className="confirm-actions">
          <button className="btn confirm" onClick={retry}>
            Try again
          </button>
        </div>
      </div>
    </div>
  );
}
