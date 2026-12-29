// Recovery decisions for voice turns. Each failure names its cause and the
// next step, and keeps typing as a fallback.

export const NO_SPEECH_TRANSCRIPT = "No speech detected";

// Message for a failed getUserMedia call, by DOMException name.
export function microphoneProblem(error: unknown) {
  const name =
    error && typeof error === "object" && "name" in error ? error.name : "";
  switch (name) {
    case "NotAllowedError":
    case "SecurityError":
      return "Microphone permission denied. Allow microphone access for this site in your browser settings, then choose Record voice again, or type your question.";
    case "NotFoundError":
    case "OverconstrainedError":
      return "No microphone found. Connect a microphone and choose Record voice again, or type your question.";
    case "NotReadableError":
    case "AbortError":
      return "Microphone is busy or unavailable. Close other apps using it and choose Record voice again, or type your question.";
    default:
      return "Voice recording is not available in this browser. Type your question instead.";
  }
}

// Message after a turn finished without any speech in the transcript.
export const NO_SPEECH_MESSAGE =
  "No speech detected. Record again closer to the microphone, or type your question.";

// Browser read-aloud failed. Retrying makes sense only if synthesis exists.
export function synthesisProblem(available: boolean) {
  return available
    ? {
        notice:
          "Could not read the reply aloud. The text is still available. Choose Retry read aloud to try again.",
        retry: true,
      }
    : {
        notice:
          "Read aloud is not available in this browser. The reply text is shown above.",
        retry: false,
      };
}

export type VoiceDone = {
  // A recorded question was sent with this turn.
  recorded: boolean;
  // At least one non-blank transcript frame arrived.
  transcript: boolean;
  // Reply audio was played from the stream.
  played: boolean;
  // The user turned audio off during this turn.
  muted: boolean;
  // The Read aloud option is on.
  readAloud: boolean;
  // Browser speech synthesis is present.
  synthesis: boolean;
  answer: string;
};
export type VoiceOutcome =
  // The turn is marked failed and Record voice is the next step.
  | { type: "no-speech"; message: string }
  // Read the answer with browser speech synthesis.
  | { type: "speak" }
  // No reply audio arrived. Offer read aloud from the text, a new upload or
  // nothing when the browser cannot speak.
  | { type: "no-audio"; message: string; retry: "speech" | "upload" | "none" }
  | { type: "ok" };

export function voiceOutcome(done: VoiceDone): VoiceOutcome {
  const answer = done.answer.trim();
  if (done.recorded && !done.transcript)
    return { type: "no-speech", message: NO_SPEECH_MESSAGE };
  if (done.played || done.muted) return { type: "ok" };
  if (done.readAloud && answer && done.synthesis) return { type: "speak" };
  if (!done.recorded) return { type: "ok" };
  if (!answer)
    return {
      type: "no-audio",
      message: "No voice reply received. Retry the upload or record again.",
      retry: "upload",
    };
  return done.synthesis
    ? {
        type: "no-audio",
        message:
          "No voice reply received. Read the text, or choose Retry read aloud.",
        retry: "speech",
      }
    : {
        type: "no-audio",
        message: "No voice reply received. The reply text is shown above.",
        retry: "none",
      };
}
