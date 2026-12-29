import { recordingSeconds } from "../lib/socket/audio";

export function VoicePrivacy() {
  return (
    <details className="mt-2 text-text-2">
      <summary className="cursor-pointer">
        Voice privacy and recording limits
      </summary>
      <span id="voice-privacy">
        Record up to 60 seconds. Choose Send recording to share audio with the
        tutor.
      </span>{" "}
      <span id="dictation-privacy">
        Dictation may send audio to your browser’s speech service. Review the
        text before sending.
      </span>
    </details>
  );
}

// A timer is not announced every second. The tutor status line says when
// recording starts and stops.
export function RecordingTimer({ elapsed }: { elapsed: number }) {
  return (
    <p role="timer" className="mt-2 text-warning">
      Recording… {elapsed} / {recordingSeconds} seconds
      {/* Token colours instead of the browser's default progress styling. */}
      <span
        role="progressbar"
        aria-label="Recording time"
        aria-valuemin={0}
        aria-valuemax={recordingSeconds}
        aria-valuenow={elapsed}
        className="mt-1 block h-1 max-w-48 rounded-full bg-surface-3"
      >
        <span
          className="block h-full rounded-full bg-warning"
          style={{ width: (100 * elapsed) / recordingSeconds + "%" }}
        />
      </span>
    </p>
  );
}
