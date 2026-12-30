"use client";
import type { FocusEvent, KeyboardEvent } from "react";
import { Answer } from "./Answer";
import { promptParagraphs, type Worksheet } from "../lib/worksheet";
import { QUESTION_KEYS_HINT, keyPress, questionMove } from "../lib/keyboard";

// The question cards are one tab stop (roving tabindex). The list handles
// keys and focus for every card and moves the tab stop in the DOM, so the
// sheet stays a plain function of its props.
function cardsOf(list: HTMLElement) {
  return [...list.querySelectorAll<HTMLElement>("[data-question]")];
}

function makeCurrent(cards: HTMLElement[], current: HTMLElement) {
  for (const card of cards) card.tabIndex = card === current ? 0 : -1;
}

function onCardFocus(event: FocusEvent<HTMLElement>) {
  // Focus inside a card, such as on Show answer, makes that card current.
  const card = (event.target as HTMLElement).closest<HTMLElement>(
    "[data-question]",
  );
  if (card) makeCurrent(cardsOf(event.currentTarget), card);
}

function onCardKey(event: KeyboardEvent<HTMLElement>) {
  const card = event.target as HTMLElement;
  // Keys on Show answer and other controls in a card keep their meaning.
  if (!card.hasAttribute("data-question")) return;
  const cards = cardsOf(event.currentTarget);
  const next = questionMove(keyPress(event), cards.indexOf(card), cards.length);
  if (next === null) return;
  event.preventDefault();
  makeCurrent(cards, cards[next]);
  cards[next].focus();
}

// One card per question: its number, the prompt with typeset formulas and an
// answer behind a disclosure. Print hides the disclosures and adds the answer
// key on its own page, as in the exported PDF.
export function WorksheetSheet({ sheet }: { sheet: Worksheet }) {
  const total = sheet.questions.length;
  const answered = sheet.questions
    .map(({ answer }, i) => ({ answer, number: i + 1 }))
    .filter(({ answer }) => answer);
  return (
    <section className="sheet panel space-y-4 break-words">
      <h2>{sheet.topic}</h2>
      <p className="text-body-sm text-text-2">
        {total} {total === 1 ? "question" : "questions"}
      </p>
      <p id="question-keys" className="sr-only">
        {QUESTION_KEYS_HINT}
      </p>
      <ol className="space-y-4" onFocus={onCardFocus} onKeyDown={onCardKey}>
        {sheet.questions.map(({ prompt, answer }, i) => (
          <li key={i}>
            <article
              data-question
              tabIndex={i === 0 ? 0 : -1}
              aria-labelledby={`question-${i + 1}`}
              aria-describedby="question-keys"
              className="question space-y-2 rounded-md border border-border bg-surface-2 p-4"
            >
              <h3 id={`question-${i + 1}`} className="text-label text-text-2">
                Question {i + 1}
              </h3>
              {promptParagraphs(prompt).map((paragraph, j) => (
                <p key={j} className="whitespace-pre-line text-reading">
                  <Answer text={paragraph} />
                </p>
              ))}
              {answer && (
                <details>
                  <summary className="cursor-pointer">
                    Show answer
                    <span className="sr-only"> to question {i + 1}</span>
                  </summary>
                  <p className="mt-2 whitespace-pre-line">
                    <Answer text={answer} />
                  </p>
                </details>
              )}
            </article>
          </li>
        ))}
      </ol>
      {answered.length > 0 && (
        <section className="key hidden" aria-labelledby="answer-key">
          <h2 id="answer-key">Answer key</h2>
          <ol className="space-y-2">
            {answered.map(({ answer, number }) => (
              <li key={number}>
                {number}. <Answer text={answer!} />
              </li>
            ))}
          </ol>
        </section>
      )}
    </section>
  );
}
