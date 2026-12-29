"use client";
import { StudyNav } from "../../components/StudyNav";
import { Answer } from "../../components/Answer";
import Link from "next/link";
import { useEffect, useReducer, useRef, useState } from "react";
import { checkSession, logout } from "../auth/actions";
import { chat } from "../../lib/socket/state";
import { askTutor } from "../../lib/socket/browser";
import { dictate, record, playback } from "../../lib/socket/audio";
import { RecordingTimer, VoicePrivacy } from "../../components/VoiceNotes";
import {
  FollowUps,
  PracticePrompts,
  subjectFor,
} from "../../components/TutorSuggestions";
import { useTutorFocus } from "../../components/useTutorFocus";

export default function Tutor() {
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
  const log = useRef<HTMLDivElement>(null);
  const last = turns.at(-1);
  const subject = subjectFor(last?.question);
  const writing = last?.status === "writing";
  const { focusAfterRender, audioControls, leaveAudioControls, stopProps } =
    useTutorFocus(writing);
  useEffect(() => {
    mounted.current = true;
    checkSession().then((user) => {
      if (mounted.current) setEmail(user);
    });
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
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [turns]);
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
      setNotice("Could not read the reply aloud. The text is still available.");
      setRetrySpeech(text);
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
  function ask(question: string, audio?: string) {
    if (!email || busy || writing || !question || listening || capture.current)
      return;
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
        setNotice("Audio playback unavailable.");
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
      dispatch({ type: "stopped", id });
    }
    cancel.current = askTutor(
      email,
      conversation.current,
      audio
        ? { type: "voice", audio, client_message_id }
        : { type: "text", text: question, client_message_id },
      (frame) => {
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
          case "done":
            if (audio && !hasTranscript) {
              setNotice(
                "No speech detected. Record again or type your question.",
              );
              dispatch({ type: "transcript", id, text: "No speech detected" });
              if (!answer)
                answer = "Try recording again closer to the microphone.";
              if (!index)
                dispatch({ type: "chunk", id, index: index++, text: answer });
            } else if (!hasAudio && !muted.current) {
              if (voice && answer.trim()) speak(answer);
              else if (audio) {
                setNotice(
                  (old) => old || "No voice reply received. Try again.",
                );
                if (answer.trim()) setRetrySpeech(answer);
                else setRetryAudio(audio);
              }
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
          case "failed":
            failed(
              audio
                ? "Voice provider failed. Record again or type your question."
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
      else setNotice("No audio recorded. Please try again.");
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
      setNotice(
        error instanceof DOMException && error.name === "NotAllowedError"
          ? "Microphone unavailable. Permission denied. Allow microphone access in browser settings or type your question."
          : "Microphone unavailable. Allow access or type your question.",
      );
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
  if (!email)
    return (
      <main>
        {email === null ? (
          <>
            <p>Study service unavailable.</p>
            <Link className="underline" href="/auth">
              Return to sign in
            </Link>
          </>
        ) : (
          "Checking session…"
        )}
      </main>
    );
  return (
    <main className="study tutor mx-auto my-0 flex min-h-[calc(100dvh-theme(spacing.8))] max-w-xl flex-col pb-20">
      <header className="flex items-center gap-3">
        <h1 className="m-0 text-title text-text">Tutor</h1>
        <Link
          href="/settings"
          title="Account settings"
          aria-label="Account settings"
          className="chip min-w-0"
        >
          <span className="text-warning">●</span>
          <span className="truncate">
            {subject ? "JEE · " + subject.name : email}
          </span>
        </Link>
        <form className="ml-auto" action={logout}>
          <button
            type="submit"
            className="whitespace-nowrap border-none bg-bg p-0 text-label text-text-2"
          >
            Sign out
          </button>
        </form>
      </header>
      {!last && (
        <p className="my-4 text-body-sm text-text-2">
          Ask a JEE question or try a practice prompt. Check the tutor’s
          reasoning. Reloading starts a new conversation.
        </p>
      )}
      <div
        ref={log}
        role="log"
        aria-label="Conversation"
        className="my-4 flex-auto max-h-[55dvh] overflow-auto space-y-4 empty:my-0 empty:flex-none"
      >
        {turns.map((turn) => (
          <article key={turn.id}>
            <div className="panel question">{turn.question}</div>
            <div
              className="panel answer whitespace-pre-wrap"
              aria-busy={turn.status === "writing"}
            >
              {turn.status === "complete" ? (
                <Answer text={turn.answer} />
              ) : (
                turn.answer
              )}
              {turn.status === "stopped" && <small> · Stopped</small>}
            </div>
          </article>
        ))}
      </div>
      {last?.status === "complete" && <FollowUps subject={subject} />}
      <PracticePrompts
        open={!last}
        disabled={busy || writing || listening || recording}
        ask={ask}
      />
      <form
        aria-label="Ask the tutor"
        className="composer text-label-sm"
        onSubmit={(e) => {
          e.preventDefault();
          ask(draft.trim());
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
          <label>
            <input
              type="checkbox"
              disabled={writing || busy}
              checked={voice}
              onChange={(e) => {
                if (!window.speechSynthesis) {
                  setNotice("Speech playback unavailable.");
                  return;
                }
                setVoice(e.target.checked);
                if (!e.target.checked) stopAudio();
              }}
            />{" "}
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
          {notice && <p>{notice}</p>}
        </div>
        {retryAudio && !writing && (
          <>
            <button
              type="button"
              onClick={() => {
                focusAfterRender("stop-answer");
                ask("Voice question", retryAudio);
              }}
            >
              Retry upload
            </button>
            <button
              type="button"
              onClick={() => {
                focusAfterRender("record");
                setRetryAudio("");
                setNotice("");
              }}
            >
              Discard recording
            </button>
          </>
        )}
        {retrySpeech && !writing && (
          <button
            type="button"
            onClick={() => {
              focusAfterRender("pause-audio");
              speak(retrySpeech);
            }}
          >
            Retry read aloud
          </button>
        )}
        {retryQuestion && !writing && (
          <button
            type="button"
            disabled={busy || listening || recording}
            onClick={() => {
              focusAfterRender("stop-answer");
              ask(retryQuestion);
            }}
          >
            Retry question
          </button>
        )}
        {/sign in again/i.test(notice) && (
          <a className="chip" href="/auth" target="_blank" rel="noopener">
            Sign in again
          </a>
        )}
      </form>
      <StudyNav active="Tutor" />
    </main>
  );
}
