// Shown when an essay could not be submitted, or is saved but not marked yet.
export default function WritingSubmitNotice({ status, busy, onRetry, onBack }) {
  const pending = status === "pending";

  return (
    <div className="confirm-overlay">
      <div className="confirm-modal" role="alert">
        <h3>{pending ? "Your writing is saved" : "Your writing was not submitted"}</h3>
        <p>
          {pending
            ? "We could not mark it yet. You can try now, or come back later."
            : "Please check your internet connection and try again. Keep this page open so you don't lose your writing."}
        </p>
        <div className="confirm-actions">
          {pending && (
            <button className="btn cancel" onClick={onBack} disabled={busy}>
              Back
            </button>
          )}
          <button className="btn confirm" onClick={onRetry} disabled={busy}>
            {busy ? "Please wait…" : pending ? "Mark my writing" : "Try again"}
          </button>
        </div>
      </div>
    </div>
  );
}
