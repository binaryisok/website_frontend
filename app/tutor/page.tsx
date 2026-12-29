"use client";
import { Answer } from "../../components/Answer";
import Link from "next/link";
import { useEffect, useReducer, useRef, useState } from "react";
import { checkSession, logout, tutorAccess } from "../auth/actions";
import { chat } from "../../lib/socket/state";
import { streamTurn } from "../../lib/socket/transport";
import {
  dictate,
  speechBuffer,
  record,
  playback,
} from "../../lib/socket/audio";
import { sets } from "../../lib/questions";
const examples = Object.values(sets).flatMap((s) => s.questions);

export default function Tutor() {
  const [email, setEmail] = useState<string | null>();
  const [turns, dispatch] = useReducer(chat, []);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [recording, setRecording] = useState(false);
  const capture = useRef<Awaited<ReturnType<typeof record>> | null>(null);
  const player = useRef<ReturnType<typeof playback> | null>(null);
  const conversation = useRef({ id: "", cursor: 0 });
  const mounted = useRef(false);
  const muted = useRef(false);
  const [voice, setVoice] = useState(false);
  const [notice, setNotice] = useState("");
  const cancel = useRef(() => {});
  const mic = useRef(() => {});
  const log = useRef<HTMLDivElement>(null);
  const last = turns.at(-1);
  const writing = last?.status === "writing";
  useEffect(() => {
    mounted.current = true;
    checkSession().then((user) => {
      if (mounted.current) setEmail(user);
    });
    return () => {
      mounted.current = false;
      capture.current?.(false);
      player.current?.stop();
      cancel.current();
      mic.current();
      window.speechSynthesis?.cancel();
    };
  }, []);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [turns]);
  function stop() {
    cancel.current();
    conversation.current = { id: "", cursor: 0 };
    player.current?.stop();
    player.current = null;
    window.speechSynthesis?.cancel();
    if (last) dispatch({ type: "stopped", id: last.id });
  }
  async function ask(question: string, audio?: string) {
    if (busy || writing || !question || listening || capture.current) return;
    setBusy(true);
    setNotice("");
    window.speechSynthesis?.cancel();
    player.current?.stop();
    player.current = null;
    muted.current = false;
    if (audio || voice) {
      try {
        player.current = playback();
      } catch {
        setNotice("Audio playback unavailable.");
      }
    }
    const access = await tutorAccess().catch(() => null);
    if (!mounted.current) return;
    setBusy(false);
    if (!access) {
      setNotice("Cannot reach your account. Try again.");
      return;
    }
    if (access.email !== email) {
      location.reload();
      return;
    }
    const id = (last?.id ?? 0) + 1;
    if (!audio) setDraft("");
    dispatch({ type: "start", question, id });
    const read = speechBuffer((sentence) => {
      if (!muted.current && window.speechSynthesis)
        speechSynthesis.speak(new SpeechSynthesisUtterance(sentence));
    });
    const client_message_id = crypto.randomUUID();
    if (!conversation.current.id) conversation.current.id = crypto.randomUUID();
    let index = 0,
      answer = "",
      hasAudio = false;
    function failed(message: string) {
      conversation.current = { id: "", cursor: 0 };
      setNotice(message);
      dispatch({ type: "stopped", id });
    }
    cancel.current = streamTurn(
      access.url,
      access.token,
      conversation.current,
      audio
        ? { type: "voice", audio, client_message_id }
        : { type: "text", text: question, client_message_id },
      (frame) => {
        switch (frame.type) {
          case "transcript":
            dispatch({ type: "transcript", id, text: frame.data });
            break;
          case "delta":
            answer += frame.data;
            dispatch({ type: "chunk", id, index: index++, text: frame.data });
            break;
          case "audio":
            if (!muted.current && player.current) {
              player.current.push(frame.data);
              hasAudio = true;
            }
            break;
          case "done":
            if (voice && !hasAudio) read(answer, true);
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
            failed("The tutor could not finish this answer. Try again.");
        }
      },
      failed,
    );
  }
  function finishRecording(send: boolean) {
    const audio = capture.current?.(send);
    capture.current = null;
    setRecording(false);
    if (send) {
      if (audio) ask("Voice question", audio);
      else setNotice("No audio recorded. Please try again.");
    }
  }
  async function startRecording() {
    setNotice("");
    setBusy(true);
    window.speechSynthesis?.cancel();
    player.current?.stop();
    player.current = null;
    try {
      const finish = await record(() => {
        const saved = capture.current?.(true) ?? "";
        capture.current = (send) => (send ? saved : "");
        setNotice("Recording stopped at 55 seconds. Send or discard it.");
      });
      if (!mounted.current) {
        finish(false);
        return;
      }
      capture.current = finish;
      setRecording(true);
    } catch {
      setNotice("Microphone unavailable. Allow access or type your question.");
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
    window.speechSynthesis?.cancel();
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
    <main className="tutor my-4 sm:my-8">
      <header className="flex items-center justify-between gap-3">
        <Link className="underline" href="/">
          ← Study desk
        </Link>
        <span className="truncate">{email}</span>
        <form action={logout}>
          <button className="whitespace-nowrap">Sign out</button>
        </form>
      </header>
      <h1>Study tutor</h1>
      <p>
        Ask a JEE question or try a practice prompt. Check the tutor’s
        reasoning. Reloading starts a new conversation.
      </p>
      <div
        ref={log}
        role="log"
        aria-label="Conversation"
        className="my-4 max-h-[45vh] overflow-auto space-y-4"
      >
        {turns.map((turn) => (
          <article key={turn.id} className="space-y-3 break-words">
            <div className="panel question">
              <p className="kicker">You</p>
              {turn.question}
            </div>
            <div
              className="panel answer whitespace-pre-wrap"
              aria-busy={turn.status === "writing"}
            >
              <p className="kicker">Tutor</p>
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
      <details open={!last} className="my-4">
        <summary className="cursor-pointer font-semibold">
          Practice questions
        </summary>
        <div className="grid gap-2 my-3 sm:grid-cols-2">
          {examples.map((q) => (
            <button
              key={q.prompt}
              className="text-sm text-left border p-3"
              disabled={busy || writing || listening || recording}
              onClick={() => ask(q.prompt)}
            >
              {q.prompt}
            </button>
          ))}
        </div>
      </details>
      <form
        className="composer"
        onSubmit={(e) => {
          e.preventDefault();
          ask(draft.trim());
        }}
      >
        <label className="font-semibold">
          Your question
          <input
            className="panel w-full my-2"
            placeholder="How does momentum affect kinetic energy?"
            maxLength={1000}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
        </label>
        <div className="flex flex-wrap gap-3 items-center">
          {writing ? (
            <button type="button" onClick={stop}>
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
          {recording ? (
            <>
              <button
                data-listening="true"
                type="button"
                onClick={() => finishRecording(true)}
              >
                Send recording
              </button>
              <button type="button" onClick={() => finishRecording(false)}>
                Discard
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={busy || writing || listening}
              onClick={startRecording}
            >
              Record voice
            </button>
          )}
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
                if (!e.target.checked) speechSynthesis.cancel();
              }}
            />{" "}
            Read aloud
          </label>
          {(voice || player.current) && (
            <button
              type="button"
              onClick={() => {
                muted.current = true;
                player.current?.stop();
                player.current = null;
                window.speechSynthesis?.cancel();
              }}
            >
              Stop audio
            </button>
          )}
        </div>
        <small>
          Record up to 55 seconds. Choose Send recording to share audio with the
          tutor. Dictation may send audio to your browser’s speech service.
          Review the text before sending.
        </small>
        {notice && <p role="status">{notice}</p>}
      </form>
    </main>
  );
}
