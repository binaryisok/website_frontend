"use client";
import Link from "next/link";
import { useEffect, useReducer, useRef, useState } from "react";
import { checkSession, logout } from "../auth/actions";
import { chat } from "../../lib/socket/state";
import { streamModel, streamText } from "../../lib/socket/transport";
import { dictate, speechBuffer } from "../../lib/socket/audio";
import { examples, explain } from "../../lib/tutor";

export default function Tutor() {
  const [email, setEmail] = useState<string | null>();
  const [turns, dispatch] = useReducer(chat, []);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [available, setAvailable] = useState(false);
  const [ai, setAi] = useState(false);
  const muted = useRef(false);
  const [voice, setVoice] = useState(false);
  const [notice, setNotice] = useState("");
  const cancel = useRef(() => {});
  const mic = useRef(() => {});
  const previous = useRef<number | undefined>(undefined);
  const log = useRef<HTMLDivElement>(null);
  const last = turns.at(-1);
  const writing = last?.status === "writing";
  useEffect(() => {
    let mounted = true;
    if (typeof LanguageModel !== "undefined")
      LanguageModel.availability()
        .then((status) => {
          if (mounted) setAvailable(status === "available");
        })
        .catch(() => {});
    checkSession().then((user) => {
      if (mounted) setEmail(user);
    });
    return () => {
      mounted = false;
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
    window.speechSynthesis?.cancel();
    if (last) dispatch({ type: "stopped", id: last.id });
  }
  async function ask(question: string) {
    if (busy || writing || !question || listening) return;
    setBusy(true);
    setNotice("");
    window.speechSynthesis?.cancel();
    const user = await checkSession();
    setBusy(false);
    if (!user) {
      setNotice("Unable to check your session. Try again.");
      return;
    }
    if (user !== email) {
      location.reload();
      return;
    }
    const id = (last?.id ?? 0) + 1;
    muted.current = false;
    const response = explain(question, previous.current);
    if (!ai && response.index !== undefined) previous.current = response.index;
    setDraft("");
    dispatch({ type: "start", question, id });
    const read = speechBuffer((sentence) => {
      if (muted.current) return;
      const utterance = new SpeechSynthesisUtterance(sentence);
      utterance.onerror = (e) => {
        if (!["canceled", "interrupted"].includes(e.error))
          setNotice("Read aloud unavailable.");
      };
      speechSynthesis.speak(utterance);
    });
    const emit = (index: number, text: string) => {
      dispatch({ type: "chunk", id, index, text });
      if (voice) read(text);
    };
    const done = () => {
      if (voice) read("", true);
      dispatch({ type: "complete", id });
    };
    if (ai) {
      const history = turns
        .filter((t) => t.status === "complete")
        .slice(-3)
        .flatMap<LanguageModelMessage>((t) => [
          { role: "user", content: t.question },
          { role: "assistant", content: t.answer.slice(0, 2000) },
        ]);
      cancel.current = streamModel(question, history, emit, done, () => {
        dispatch({ type: "stopped", id });
        setNotice(
          "On-device answer interrupted. Try again or switch to practice questions.",
        );
      });
    } else cancel.current = streamText(response.text, emit, done);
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
    <main className="my-4 sm:my-8">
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
        {ai
          ? "Ask a JEE question. On-device AI can make mistakes."
          : "Local practice · Ask about one of six examples, then ask for a hint or explanation."}{" "}
        Chat clears on reload.
        {available && (
          <label className="block my-3">
            <input
              type="checkbox"
              checked={ai}
              disabled={writing || busy}
              onChange={(e) => setAi(e.target.checked)}
            />{" "}
            Use on-device AI
          </label>
        )}
      </p>
      <div
        ref={log}
        role="log"
        aria-label="Conversation"
        className="my-4 max-h-[45vh] overflow-auto space-y-4"
      >
        {turns.map((turn) => (
          <article key={turn.id} className="space-y-3 break-words">
            <div className="panel ml-8">
              <p className="kicker">You</p>
              {turn.question}
            </div>
            <div
              className="mr-8 p-2 whitespace-pre-wrap"
              aria-busy={turn.status === "writing"}
            >
              <p className="kicker">Tutor</p>
              {turn.answer}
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
              disabled={busy || writing || listening}
              onClick={() => ask(q.prompt)}
            >
              {q.prompt}
            </button>
          ))}
        </div>
      </details>
      <form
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
            <button disabled={!draft.trim() || busy || listening}>Send</button>
          )}
          <button type="button" disabled={busy || writing} onClick={listen}>
            {listening ? "Cancel dictation" : "Dictate"}
          </button>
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
          {voice && (
            <button
              type="button"
              onClick={() => {
                muted.current = true;
                speechSynthesis.cancel();
              }}
            >
              Stop audio
            </button>
          )}
        </div>
        <small>
          Dictation may send audio to your browser’s speech service. Review the
          text before sending.
        </small>
        {notice && <p role="status">{notice}</p>}
      </form>
    </main>
  );
}
