"use client";
import { useState } from "react";
import { Paper } from "../../components/Paper";
import { quiz } from "../../lib/pyq";
export default function Practice() {
  const [answer, setAnswer] = useState<number>();
  return (
    <main>
      <h1>{answer === undefined ? "PYQ practice" : "Results"}</h1>
      <Paper answer={answer} />
      {answer === undefined ? (
        <form
          className="my-6 space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            setAnswer(Number(new FormData(event.currentTarget).get("choice")));
          }}
        >
          {quiz.choices.map((choice, i) => (
            <label className="block panel" key={choice}>
              <input type="radio" name="choice" value={i} required /> {choice}
            </label>
          ))}
          <button>Submit answer</button>
        </form>
      ) : (
        <a
          className="underline block my-6"
          href={"/share?math2024q2=" + answer}
        >
          Share result
        </a>
      )}
    </main>
  );
}
