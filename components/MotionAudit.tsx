import Link from "next/link";
import {
  MOTIONS,
  REDUCED_RULE,
  audit,
  changes,
  timing,
} from "../lib/motionAudit";

// Motion audit at /design/motion: every animation and transition with what
// the reduced-motion rule turns it into. The data and checks live in
// lib/motionAudit.ts.

const kindName = {
  transition: "Transition",
  animation: "Animation",
  script: "Script",
} as const;

export function MotionAudit() {
  const rows = MOTIONS.map((motion) => ({ motion, verdict: audit(motion) }));
  const failing = rows.filter((row) => !row.verdict.meets).length;
  return (
    <main className="mx-auto my-0 space-y-8 pb-12">
      <header className="space-y-2">
        <Link href="/design">← Design system</Link>
        <h1 className="m-0 text-headline-lg text-text">Motion audit</h1>
        <p className="text-body text-text-2">
          Every animation and transition in the app, checked against the
          reduced-motion rule. The rule applies when the device asks for reduced
          motion or when Motion is set to Reduce in{" "}
          <Link href="/settings/display">display settings</Link>.
        </p>
      </header>

      <section aria-labelledby="rule" className="space-y-4">
        <h2 id="rule" className="m-0 text-title text-text">
          Reduced-motion rule
        </h2>
        <ul className="panel list-disc space-y-2 pl-8 text-body-sm text-text-2">
          <li>
            Animations and transitions last{" "}
            <code>--duration-{REDUCED_RULE.duration}</code> (120 ms).
          </li>
          <li>
            Only {REDUCED_RULE.transitionProperties.join(", ")} transition.
          </li>
          <li>Loops play once.</li>
          <li>Smooth scrolling is off.</li>
          <li>
            Entrances that move swap to the opacity-only{" "}
            <code>{REDUCED_RULE.fadeKeyframes}</code>:{" "}
            {REDUCED_RULE.fadeSwap.map((s, i) => (
              <span key={s}>
                {i > 0 && ", "}
                <code>{s}</code>
              </span>
            ))}
            .
          </li>
          <li>Printing turns off every animation and transition.</li>
        </ul>
      </section>

      <section aria-labelledby="inventory" className="space-y-4">
        <h2 id="inventory" className="m-0 text-title text-text">
          Inventory
        </h2>
        <p role="status" className="text-body-sm text-text-2">
          {failing === 0
            ? `All ${rows.length} motions meet the rule.`
            : `${failing} of ${rows.length} motions do not meet the rule.`}
        </p>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-body-sm">
            <caption className="sr-only">
              Animations and transitions against the reduced-motion rule
            </caption>
            <thead className="text-label text-text">
              <tr>
                {[
                  "Motion",
                  "Kind",
                  "Where",
                  "Changes",
                  "Full motion",
                  "Reduced motion",
                  "Rule",
                ].map((h) => (
                  <th
                    key={h}
                    scope="col"
                    className="border-b border-border-strong p-2 align-bottom"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="text-text-2">
              {rows.map(({ motion, verdict }) => (
                <tr key={motion.name} className="border-b border-border">
                  <th scope="row" className="p-2 align-top text-text">
                    {motion.name}
                    <code className="block text-caption text-text-2">
                      {motion.source}
                    </code>
                  </th>
                  <td className="p-2 align-top">{kindName[motion.kind]}</td>
                  <td className="p-2 align-top">{motion.where}</td>
                  <td className="p-2 align-top">{changes(motion)}</td>
                  <td className="p-2 align-top">{timing(motion)}</td>
                  <td className="p-2 align-top">
                    {verdict.reduced}
                    {verdict.notes.map((note) => (
                      <span key={note} className="block text-caption">
                        {note}
                      </span>
                    ))}
                  </td>
                  <td className="p-2 align-top">
                    <span
                      className={
                        "chip " +
                        (verdict.meets
                          ? "bg-success-container text-success"
                          : "bg-error-container text-error")
                      }
                    >
                      <span aria-hidden>{verdict.meets ? "✓" : "✗"}</span>
                      {verdict.meets ? "Meets" : "Fails"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
