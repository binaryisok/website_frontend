"use client";
import { StudyNav } from "./StudyNav";
import Link from "next/link";
import { useEffect, useReducer, useRef, useState } from "react";
import { checkSession, logout } from "../app/auth/actions";
import { activity, chat, phase } from "../lib/socket/state";
import { askTutor } from "../lib/socket/browser";
import { forget, recall, remember } from "../lib/socket/memory";
import { dictate, record, playback } from "../lib/socket/audio";
import {
  microphoneProblem,
  NO_SPEECH_TRANSCRIPT,
  synthesisProblem,
  voiceOutcome,
} from "../lib/socket/voice";
import { RecordingTimer, VoicePrivacy } from "./VoiceNotes";
import { FollowUps, PracticePrompts } from "./TutorSuggestions";
import { subjectFor, type TutorPrompt } from "../lib/prompts";
import { SessionFailure } from "./TutorStates";
import { useTutorFocus } from "./useTutorFocus";
import { TutorRetries } from "./TutorRetries";
import { SLOW_MESSAGE, TutorLog, useSlowResponse } from "./TutorLog";
import { TutorExport } from "./TutorExport";
import { TutorOffline, useOfflineQueue } from "./TutorOffline";

function canSpeak() {
  return (
    typeof window.speechSynthesis?.speak === "function" &&
    typeof window.SpeechSynthesisUtterance === "function"
  );
}

// The page passes the practice prompts so the client bundle does not carry the
// question bank with its choices and solutions.
export function Tutor({ prompts }: { prompts: TutorPrompt[] }) {
  const [email, setEmail] = useState<string | null>();
  const [turns, dispatch] = useReducer(chat, []);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [saved, setSaved] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  const [retryAudio, setRetryAudio] = useState("");
  const [retrySpeech, setRetrySpeech] = useState("");
  const utterance = useRef<SpeechSynthesisUtterance | null>(null);
  const capture = useRef<Awaited<ReturnType<typeof record>> | null>(null);
  const player = useRef<ReturnType<typeof playback> | null>(null);
  const conversation = useRef({ id: "", cursor: 0 });
  const mounted = useRef(false);
  const muted = useRef(false);
  const [voice, setVoice] = useState(false);
  const [progress, setProgress] = useState("");
  const [retryQuestion, setRetryQuestion] = useState("");
  const [notice, setNotice] = useState("");
  const cancel = useRef(() => {});
  const mic = useRef(() => {});
  const attempt = useRef<{ question: string; audio?: string }>({
    question: "",
  });
  const last = turns.at(-1);
  const subject = subjectFor(prompts, last?.question);
  const writing = last?.status === "writing";
  const slow = useSlowResponse(activity(last));
  const state = phase(last, slow);
  const idle = !busy && !writing && !listening && !recording && !retryQuestion;
  const outbox = useOfflineQueue({ email, idle, ask, setDraft, setNotice });
  const tutorFocus = useTutorFocus(writing);
  const { focusAfterRender, audioControls, leaveAudioControls, stopProps } =
    tutorFocus;
  function loadSession() {
    setEmail(undefined);
    checkSession().then(
      (user) => {
        if (mounted.current) setEmail(user);
      },
      () => {
        if (mounted.current) setEmail(null);
      },
    );
  }
  useEffect(() => {
    mounted.current = true;
    loadSession();
    return () => {
      mounted.current = false;
      capture.current?.(false);
      utterance.current = null;
      player.current?.stop();
      cancel.current();
      mic.current();
      window.speechSynthesis?.cancel();
    };
  }, []);
  useEffect(() => {
    const kept = email && recall(email);
    if (!kept) return;
    conversation.current = kept.conversation;
    dispatch({ type: "restore", turns: kept.turns });
  }, [email]);
  useEffect(() => {
    if (email) remember(email, turns, conversation.current);
  }, [email, turns]);
  function stopAudio() {
    leaveAudioControls();
    muted.current = true;
    utterance.current = null;
    window.speechSynthesis?.cancel();
    player.current?.stop();
    player.current = null;
    setPlaying(false);
    setPaused(false);
  }
  function speak(text: string) {
    stopAudio();
    setNotice("");
    setRetrySpeech("");
    function fail() {
      stopAudio();
      const problem = synthesisProblem(canSpeak());
      setNotice(problem.notice);
      if (problem.retry) setRetrySpeech(text);
    }
    try {
      const item = new SpeechSynthesisUtterance(text);
      utterance.current = item;
      item.onend = () => {
        if (utterance.current === item) stopAudio();
      };
      item.onerror = () => {
        if (utterance.current === item) fail();
      };
      setPlaying(true);
      window.speechSynthesis.speak(item);
    } catch {
      fail();
    }
  }
  async function toggleAudio() {
    const active = player.current;
    try {
      if (active) await (paused ? active.resume() : active.pause());
      else if (paused) speechSynthesis.resume();
      else speechSynthesis.pause();
      if (active === player.current && (active || utterance.current))
        setPaused(!paused);
    } catch {
      if (active !== player.current) return;
      stopAudio();
      setNotice("Audio playback interrupted.");
      if (last?.answer) setRetrySpeech(last.answer);
    }
  }
  function stop() {
    cancel.current();
    conversation.current = { id: "", cursor: 0 };
    stopAudio();
    if (last) dispatch({ type: "stopped", id: last.id });
  }
  // Abandon a slow answer and send the same question in a new conversation.
  function retrySlow() {
    const { question, audio } = attempt.current;
    focusAfterRender("stop-answer");
    stop();
    ask(question, audio, true);
  }
  function ask(question: string, audio?: string, restart = false) {
    if (
      !email ||
      busy ||
      (writing && !restart) ||
      !question ||
      listening ||
      capture.current
    )
      return;
    attempt.current = { question, audio };
    setRetryAudio("");
    setRetrySpeech("");
    setRetryQuestion("");
    setNotice("");
    setProgress(audio ? "Uploading recording…" : "Connecting to the tutor…");
    stopAudio();
    muted.current = false;
    if (audio || voice) {
      try {
        player.current = playback(() => {
          leaveAudioControls();
          setPlaying(false);
        });
      } catch {
        setNotice("Audio playback is unavailable. Read the reply instead.");
      }
    }
    const id = (last?.id ?? 0) + 1;
    if (!audio)
      setDraft((current) => (current.trim() === question ? "" : current));
    dispatch({ type: "start", question, id });
    const client_message_id = crypto.randomUUID();
    if (!conversation.current.id) conversation.current.id = crypto.randomUUID();
    let index = 0,
      answer = "",
      hasTranscript = false,
      hasAudio = false;
    function failed(message: string) {
      conversation.current = { id: "", cursor: 0 };
      setNotice(message);
      if (audio && answer.trim()) setRetrySpeech(answer);
      else if (audio) setRetryAudio(audio);
      else {
        setRetryQuestion(question);
        setDraft((current) => current || question);
      }
      // A typed question the tutor never took is rolled back to the composer.
      dispatch({ type: "failed", id, message, rollback: !audio });
    }
    cancel.current = askTutor(
      email,
      conversation.current,
      audio
        ? { type: "voice", audio, client_message_id }
        : { type: "text", text: question, client_message_id },
      (frame) => {
        dispatch({ type: "accepted", id });
        switch (frame.type) {
          case "transcript":
            if (!hasTranscript && !frame.data.trim()) {
              setProgress("Listening for speech…");
              break;
            }
            hasTranscript = true;
            setProgress("Preparing voice reply…");
            dispatch({ type: "transcript", id, text: frame.data });
            break;
          case "delta":
            answer += frame.data;
            dispatch({ type: "chunk", id, index: index++, text: frame.data });
            break;
          case "audio":
            if (!muted.current && player.current) {
              try {
                player.current.push(frame.data);
                hasAudio = true;
                setPlaying(true);
              } catch {
                hasAudio = false;
                setPaused(false);
                player.current.stop();
                player.current = null;
                setPlaying(false);
                setNotice(
                  "Could not play tutor audio. You can still read the reply.",
                );
              }
            }
            break;
          case "done": {
            const outcome = voiceOutcome({
              recorded: !!audio,
              transcript: hasTranscript,
              played: hasAudio,
              muted: muted.current,
              readAloud: voice,
              synthesis: canSpeak(),
              answer,
            });
            if (outcome.type === "no-speech") {
              // Nothing to retry: the same audio would be silent again.
              stopAudio();
              setNotice(outcome.message);
              focusAfterRender("record");
              dispatch({ type: "transcript", id, text: NO_SPEECH_TRANSCRIPT });
              dispatch({ type: "failed", id, message: outcome.message });
              break;
            }
            if (outcome.type === "speak") speak(answer);
            if (outcome.type === "no-audio") {
              setNotice((old) => old || outcome.message);
              if (outcome.retry === "speech") setRetrySpeech(answer);
              if (outcome.retry === "upload") setRetryAudio(audio!);
            }
            if (!answer)
              dispatch({
                type: "chunk",
                id,
                index: index++,
                text: hasAudio ? "Voice reply" : "No text returned.",
              });
            dispatch({ type: "complete", id });
            break;
          }
          case "failed":
            failed(
              audio
                ? "The voice reply did not arrive. Retry the upload, record again or type your question."
                : "The tutor could not finish this answer. Try again.",
            );
        }
      },
      failed,
      setProgress,
    );
  }
  function finishRecording(send: boolean) {
    const audio = capture.current?.(send);
    capture.current = null;
    setRecording(false);
    setSaved(false);
    setRetryAudio("");
    setRetrySpeech("");
    setRetryQuestion("");
    setNotice("");
    focusAfterRender(send && audio ? "stop-answer" : "record");
    if (send) {
      if (audio) ask("Voice question", audio);
      else
        setNotice(
          "No audio was recorded. Record again, or type your question.",
        );
    }
  }
  async function startRecording() {
    setRetryAudio("");
    setRetrySpeech("");
    setRetryQuestion("");
    setNotice("");
    setBusy(true);
    stopAudio();
    try {
      const finish = await record(
        () => {
          const saved = capture.current?.(true) ?? "";
          capture.current = (send) => (send ? saved : "");
          setSaved(true);
          setNotice("Recording stopped at 60 seconds. Send or discard it.");
        },
        () => {
          finishRecording(false);
          setNotice("Microphone disconnected. Reconnect it and record again.");
        },
        setElapsed,
      );
      if (!mounted.current) {
        finish(false);
        return;
      }
      capture.current = finish;
      setElapsed(0);
      setRecording(true);
      setNotice("Recording started. Send or discard the recording when ready.");
    } catch (error) {
      setNotice(microphoneProblem(error));
      // Record voice was disabled while asking, which drops its focus.
      focusAfterRender("record");
    } finally {
      setBusy(false);
    }
  }
  function listen() {
    if (listening) {
      mic.current();
      return;
    }
    const Recognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      setNotice("This browser does not support dictation. Type your question.");
      return;
    }
    stopAudio();
    setRetryAudio("");
    setRetrySpeech("");
    setRetryQuestion("");
    setNotice("");
    setListening(true);
    mic.current = dictate(
      new Recognition(),
      (text) => setDraft((old) => (old + " " + text).trim().slice(0, 1000)),
      (error) => {
        setListening(false);
        setNotice(error ?? "");
      },
    );
  }
  if (email === null)
    return (
      <main className="study tutor mx-auto my-0 max-w-xl">
        <header className="flex items-center gap-3">
          <h1 className="m-0 text-title text-text">Tutor</h1>
        </header>
        <SessionFailure retry={loadSession} />
      </main>
    );
  if (!email)
    return (
      <main>
        <p role="status">Checking session…</p>
      </main>
    );
  const account = subject ? "JEE · " + subject.name : email;
  return (
    <main className="study tutor mx-auto my-0 flex min-h-[calc(100dvh-theme(spacing.8))] max-w-xl flex-col pb-20">
      <header className="flex items-center gap-3">
        <h1 className="m-0 text-title text-text">Tutor</h1>
        {/* The name keeps the visible text so voice control users can say it. */}
        <Link
          href="/settings"
          title="Account settings"
          aria-label={"Account settings, " + account}
          className="chip min-w-0"
        >
          <span aria-hidden="true" data-account-dot className="text-text-3">
            ●
          </span>
          <span className="truncate">{account}</span>
        </Link>
        <form className="ml-auto" action={logout} onSubmit={forget}>
          <button
            type="submit"
            className="whitespace-nowrap border-none bg-bg p-0 text-label text-text-2"
          >
            Sign out
          </button>
        </form>
      </header>
      <TutorLog turns={turns} phase={state} retrySlow={retrySlow} />
      {!writing && <FollowUps subject={subject} />}
      {!writing && last && <TutorExport turns={turns} announce={setNotice} />}
      <PracticePrompts
        prompts={prompts}
        open={!last}
        disabled={busy || writing || listening || recording}
        ask={outbox.ask}
      />
      <TutorOffline {...outbox} />
      <form
        aria-label="Ask the tutor"
        className="composer text-label-sm"
        onKeyDown={(e) => tutorFocus.onComposerKey(e, stop)}
        onSubmit={(e) => {
          e.preventDefault();
          outbox.ask(draft.trim());
        }}
      >
        <label>
          <span className="sr-only">Your question</span>
          <input
            data-focus="question"
            className="w-full mb-2 rounded-full bg-surface-2 border border-border-strong p-4 text-body"
            placeholder="Ask anything about JEE…"
            maxLength={1000}
            disabled={busy}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
        </label>
        <div className="flex flex-wrap gap-2 items-center">
          {writing ? (
            <button
              type="button"
              data-focus="stop-answer"
              aria-keyshortcuts="Escape"
              {...stopProps}
              onClick={() => {
                focusAfterRender("question");
                stop();
              }}
            >
              Stop answer
            </button>
          ) : (
            <button disabled={!draft.trim() || busy || listening || recording}>
              Send
            </button>
          )}
          <button
            type="button"
            disabled={busy || writing || recording}
            data-listening={listening}
            aria-describedby="dictation-privacy"
            onClick={listen}
          >
            {listening ? "Cancel dictation" : "Dictate"}
          </button>
          <div role="group" aria-label="Voice recording" className="contents">
            {/* One button element toggles so keyboard focus stays on it. */}
            {recording ? (
              <button
                data-listening="true"
                type="button"
                aria-describedby="voice-privacy"
                onClick={() => finishRecording(true)}
              >
                Send recording
              </button>
            ) : (
              <button
                type="button"
                data-focus="record"
                aria-describedby="voice-privacy"
                disabled={busy || writing || listening}
                onClick={startRecording}
              >
                Record voice
              </button>
            )}
            {recording && (
              <button
                type="button"
                aria-label="Discard recording"
                onClick={() => finishRecording(false)}
              >
                Discard
              </button>
            )}
          </div>
          <label className="inline-flex min-h-11 items-center gap-2 px-1">
            <input
              className="m-0 size-4"
              type="checkbox"
              disabled={writing || busy}
              checked={voice}
              onChange={(e) => {
                if (!window.speechSynthesis) {
                  setNotice(
                    "Read aloud is not available in this browser. Read the reply instead.",
                  );
                  return;
                }
                setVoice(e.target.checked);
                if (!e.target.checked) stopAudio();
              }}
            />
            Read aloud
          </label>
          <div
            ref={audioControls}
            role="group"
            aria-label="Reply audio"
            className="contents"
          >
            {playing && (
              <>
                <button
                  type="button"
                  data-focus="pause-audio"
                  onClick={toggleAudio}
                >
                  {paused ? "Resume audio" : "Pause audio"}
                </button>
                <button type="button" onClick={stopAudio}>
                  Stop audio
                </button>
              </>
            )}
          </div>
        </div>
        <VoicePrivacy />
        {recording && !saved && <RecordingTimer elapsed={elapsed} />}
        {/* Stays mounted so screen readers announce changes to its text. */}
        <div role="status">
          {writing && progress && <p>{progress}</p>}
          {state === "slow" && <p>{SLOW_MESSAGE}</p>}
          {notice && (
            // The failed answer already shows this error, so only announce it.
            <p className={notice === last?.error ? "sr-only" : undefined}>
              {notice}
            </p>
          )}
        </div>
        <TutorRetries
          audio={!!retryAudio && !writing}
          speech={!!retrySpeech && !writing}
          question={!!retryQuestion && !writing}
          notice={notice}
          disabled={busy || listening || recording}
          retryUpload={() => {
            focusAfterRender("stop-answer");
            ask("Voice question", retryAudio);
          }}
          discardRecording={() => {
            focusAfterRender("record");
            setRetryAudio("");
            setNotice("");
          }}
          retrySpeech={() => {
            focusAfterRender("pause-audio");
            speak(retrySpeech);
          }}
          retryQuestion={() => {
            focusAfterRender("stop-answer");
            ask(retryQuestion);
          }}
        />
      </form>
      <StudyNav active="Tutor" />
    </main>
  );
}
