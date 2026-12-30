// Lessons are original content bundled with the frontend. The backend
// OpenAPI has no lesson endpoints yet. Text may contain $…$ TeX.
export type Check = {
  prompt: string;
  choices: string[];
  key: number;
  correct: string;
  incorrect: string;
};
export type Section = {
  title: string;
  body: string[];
  theorem?: string;
  // `source` is the exam label shown on the worked example card.
  example?: {
    prompt: string;
    steps: string[];
    hint: string[];
    source?: string;
  };
  check?: Check;
};
export type Lesson = {
  id: string;
  title: string;
  subject: string;
  sections: Section[];
};

export const lessons: Record<string, Lesson> = {
  "maxima-minima": {
    id: "maxima-minima",
    title: "Maxima and Minima",
    subject: "Mathematics",
    sections: [
      {
        title: "First derivative test",
        body: [
          "A point $c$ where $f'(c) = 0$ is a stationary point. To classify it, look at the sign of $f'$ just before and just after $c$.",
          "If $f'$ changes from positive to negative, the function rises and then falls, so $c$ is a local maximum. A change from negative to positive gives a local minimum.",
        ],
        theorem:
          "If $f'$ changes sign from $+$ to $-$ at $c$, then $f$ has a local maximum at $c$.",
        check: {
          prompt: "For $f(x) = x^2 - 4x$, what kind of point is $x = 2$?",
          choices: [
            "A local maximum",
            "A local minimum",
            "Not a stationary point",
            "A point of inflection",
          ],
          key: 1,
          correct:
            "Correct. $f'(x) = 2x - 4$ changes from negative to positive at $x = 2$.",
          incorrect:
            "Not quite. Check the sign of $f'(x) = 2x - 4$ on each side of $x = 2$.",
        },
      },
      {
        title: "Second derivative test",
        body: [
          "Once we locate a stationary point $c$ where $f'(c) = 0$, we need to decide whether the function reaches a peak or a valley there. The sign of the second derivative $f''(c)$ gives the local concavity of the curve, so we can classify the point without checking neighbouring values. If the curve is concave downward, the slopes decrease through zero, which confirms a local maximum.",
        ],
        theorem:
          "If $f'(c) = 0$ and $f''(c) < 0$, then $f$ has a local maximum at $c$.",
        example: {
          prompt: "Find the local extrema of $f(x) = x^3 - 3x + 2$.",
          source: "JEE Main",
          steps: ["$f'(x) = 3x^2 - 3 = 0$ so $x = \\pm 1$", "$f''(x) = 6x$"],
          hint: [
            "At $x = -1$, $f''(-1) = -6 < 0$, so $x = -1$ is a local maximum.",
            "At $x = 1$, $f''(1) = 6 > 0$, so $x = 1$ is a local minimum.",
          ],
        },
        check: {
          prompt:
            "If $f'(c) = 0$ and $f''(c) = 0$ for a twice-differentiable function $f$, what can be concluded about $x = c$?",
          choices: [
            "It is definitely a local maximum",
            "It is definitely a local minimum",
            "The second derivative test is inconclusive",
            "It must be a point of inflection",
          ],
          key: 2,
          correct:
            "Correct. When $f''(c) = 0$, use the first derivative sign-change test or higher derivatives.",
          incorrect:
            "Not quite. A zero second derivative gives no conclusion on its own. Compare $x^4$ and $x^3$ at $x = 0$.",
        },
      },
      {
        title: "Absolute extrema on a closed interval",
        body: [
          "A continuous function on $[a, b]$ attains a greatest and a least value. They occur either at a stationary point inside the interval or at an endpoint.",
          "Evaluate $f$ at every stationary point in $(a, b)$ and at $a$ and $b$, then compare the values.",
        ],
        example: {
          prompt:
            "Find the greatest value of $f(x) = x^3 - 3x + 2$ on $[0, 2]$.",
          steps: [
            "Stationary point in the interval: $x = 1$, $f(1) = 0$",
            "Endpoints: $f(0) = 2$, $f(2) = 4$",
          ],
          hint: ["Compare $0$, $2$ and $4$. The greatest value is $f(2) = 4$."],
        },
      },
    ],
  },
};

// Percentage of the lesson reached when reading section `index`.
export function progress(lesson: Lesson, index: number) {
  return Math.round((100 * (index + 1)) / lesson.sections.length);
}

export type Entry = { title: string; state: "done" | "current" | "next" };
// Table of contents for the desktop sidebar, relative to section `index`.
export function contents(lesson: Lesson, index: number): Entry[] {
  return lesson.sections.map((section, i) => ({
    title: i + 1 + ". " + section.title,
    state: i < index ? "done" : i === index ? "current" : "next",
  }));
}

export function isCorrect(check: Check, choice: number) {
  return choice === check.key;
}

// Bump this namespace when section order changes.
const prefix = "jee.learn.v1.";
export function loadSection(storage: Pick<Storage, "getItem">, lesson: Lesson) {
  const value = Number(storage.getItem(prefix + lesson.id));
  return Number.isInteger(value) && value >= 0 && value < lesson.sections.length
    ? value
    : 0;
}
// The saved section, or undefined when the lesson has not been opened.
export function savedSection(
  storage: Pick<Storage, "getItem">,
  lesson: Lesson,
) {
  return storage.getItem(prefix + lesson.id) === null
    ? undefined
    : loadSection(storage, lesson);
}
export function saveSection(
  storage: Pick<Storage, "setItem">,
  lesson: Lesson,
  index: number,
) {
  if (!Number.isInteger(index) || index < 0 || index >= lesson.sections.length)
    throw RangeError("section out of range");
  storage.setItem(prefix + lesson.id, String(index));
}
