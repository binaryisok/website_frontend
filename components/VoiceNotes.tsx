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
      Dictation may send audio to your browser’s speech service. Review the text
      before sending.
    </details>
  );
}

// A timer is not announced every second. The tutor status line says when
// recording starts and stops.
export function RecordingTimer({ elapsed }: { elapsed: number }) {
  return (
    <p role="timer" className="mt-2 text-warning">
      Recording… {elapsed} / {recordingSeconds} seconds{" "}
      <progress
        aria-label="Recording time"
        value={elapsed}
        max={recordingSeconds}
      />
    </p>
  );
}
