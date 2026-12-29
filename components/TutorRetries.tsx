// Recovery actions shown under the tutor status line after a failed turn,
// laid out in one row with the same gaps as the composer controls.
export function TutorRetries({
  audio,
  speech,
  question,
  notice,
  disabled,
  retryUpload,
  discardRecording,
  retrySpeech,
  retryQuestion,
}: {
  audio: boolean;
  speech: boolean;
  question: boolean;
  notice: string;
  disabled: boolean;
  retryUpload: () => void;
  discardRecording: () => void;
  retrySpeech: () => void;
  retryQuestion: () => void;
}) {
  const signIn = /sign in again/i.test(notice);
  if (!audio && !speech && !question && !signIn) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      {audio && (
        <div role="group" aria-label="Failed recording" className="contents">
          <button type="button" onClick={retryUpload}>
            Retry upload
          </button>
          <button type="button" onClick={discardRecording}>
            Discard recording
          </button>
        </div>
      )}
      {speech && (
        <button type="button" onClick={retrySpeech}>
          Retry read aloud
        </button>
      )}
      {question && (
        <button type="button" disabled={disabled} onClick={retryQuestion}>
          Retry question
        </button>
      )}
      {signIn && (
        <a className="chip" href="/auth" target="_blank" rel="noopener">
          Sign in again
        </a>
      )}
    </div>
  );
}
