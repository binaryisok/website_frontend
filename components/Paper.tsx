import { paper, quiz } from "../lib/pyq";
import { score } from "../lib/practice";
export function Paper({ answer }: { answer?: number }) {
  return (
    <>
      <p className="kicker">{paper}</p>
      <p className="my-4">{quiz.prompt}</p>
      {answer !== undefined && (
        <section className="panel space-y-3">
          <h2>Score {score([quiz], [answer])} / 1</h2>
          <p>Selected answer: {quiz.choices[answer]}</p>
          <p>Correct answer: {quiz.choices[quiz.key]}</p>
          <p>{quiz.solution}</p>
        </section>
      )}
      <a
        className="underline"
        href="https://jeeadv.ac.in/past_qps/2024_1_English.pdf"
      >
        Adapted from the official paper
      </a>
    </>
  );
}
