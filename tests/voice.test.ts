import test from "node:test";
import assert from "node:assert/strict";
import {
  microphoneProblem,
  NO_SPEECH_MESSAGE,
  synthesisProblem,
  voiceOutcome,
  type VoiceDone,
} from "../lib/socket/voice";

function domError(name: string) {
  return Object.assign(new Error(name), { name });
}

test("microphone permission denial explains how to allow access", () => {
  for (const name of ["NotAllowedError", "SecurityError"]) {
    const message = microphoneProblem(domError(name));
    assert.match(message, /permission denied/i);
    assert.match(message, /browser settings/);
    assert.match(message, /Record voice again/);
    assert.match(message, /type your question/);
  }
});

test("missing, busy and unsupported microphones get distinct messages", () => {
  const missing = microphoneProblem(domError("NotFoundError"));
  const busy = microphoneProblem(domError("NotReadableError"));
  const unsupported = microphoneProblem(new TypeError("no mediaDevices"));
  assert.match(missing, /No microphone found/);
  assert.equal(microphoneProblem(domError("OverconstrainedError")), missing);
  assert.match(busy, /busy/);
  assert.equal(microphoneProblem(domError("AbortError")), busy);
  assert.match(unsupported, /not available in this browser/);
  assert.doesNotMatch(unsupported, /again/);
  assert.equal(microphoneProblem(undefined), unsupported);
  assert.equal(microphoneProblem("denied"), unsupported);
});

test("synthesis failure offers a retry only when the browser can speak", () => {
  assert.deepEqual(synthesisProblem(true).retry, true);
  assert.match(synthesisProblem(true).notice, /Retry read aloud/);
  assert.deepEqual(synthesisProblem(false).retry, false);
  assert.match(synthesisProblem(false).notice, /not available/);
  assert.doesNotMatch(synthesisProblem(false).notice, /Retry/);
});

const voiceTurn: VoiceDone = {
  recorded: true,
  transcript: true,
  played: true,
  muted: false,
  readAloud: false,
  synthesis: true,
  answer: "Voice answer",
};

test("empty transcript fails the turn even when text arrived", () => {
  for (const answer of ["", "  ", "Try again"]) {
    assert.deepEqual(
      voiceOutcome({ ...voiceTurn, transcript: false, answer }),
      { type: "no-speech", message: NO_SPEECH_MESSAGE },
    );
  }
  assert.match(NO_SPEECH_MESSAGE, /Record again/);
  assert.match(NO_SPEECH_MESSAGE, /type your question/);
});

test("played or muted replies need no recovery", () => {
  assert.deepEqual(voiceOutcome(voiceTurn), { type: "ok" });
  assert.deepEqual(voiceOutcome({ ...voiceTurn, played: false, muted: true }), {
    type: "ok",
  });
});

test("missing reply audio falls back to read aloud, text or a new upload", () => {
  const silent = { ...voiceTurn, played: false };
  assert.deepEqual(voiceOutcome({ ...silent, readAloud: true }), {
    type: "speak",
  });
  const speech = voiceOutcome(silent);
  assert.equal(speech.type === "no-audio" && speech.retry, "speech");
  const textOnly = voiceOutcome({ ...silent, synthesis: false });
  assert.equal(textOnly.type === "no-audio" && textOnly.retry, "none");
  assert.match(
    textOnly.type === "no-audio" ? textOnly.message : "",
    /text is shown/,
  );
  for (const answer of ["", " "]) {
    const upload = voiceOutcome({ ...silent, answer, readAloud: true });
    assert.equal(upload.type === "no-audio" && upload.retry, "upload");
  }
});

test("text turns read aloud only when asked and possible", () => {
  const text = { ...voiceTurn, recorded: false, played: false };
  assert.deepEqual(voiceOutcome(text), { type: "ok" });
  assert.deepEqual(voiceOutcome({ ...text, readAloud: true }), {
    type: "speak",
  });
  assert.deepEqual(voiceOutcome({ ...text, readAloud: true, answer: "" }), {
    type: "ok",
  });
});
