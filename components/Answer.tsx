"use client";
import { memo, useRef, useEffect } from "react";

// KaTeX and mhchem are about 83 KiB gzipped. Fetch them with the first formula
// so pages whose answers have no formulas do not download them.
let typesetter: Promise<typeof import("katex").default> | undefined;
function loadKatex() {
  if (!typesetter) {
    // mhchem registers \ce on KaTeX itself; fetch both chunks in parallel.
    typesetter = Promise.all([
      import("katex"),
      import("katex/contrib/mhchem"),
    ]).then(([{ default: katex }]) => katex);
    // Let a later formula retry after a failed chunk download.
    typesetter.catch(() => (typesetter = undefined));
  }
  return typesetter;
}

// Only render completed formulas. Keep unmatched delimiters and prose as text.
export const Answer = memo(function Answer({ text }: { text: string }) {
  return (
    <>
      {text
        .split(/(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\(.+?\\\)|\$[^$\n]+?\$)/g)
        .map((part, i) => {
          if (i % 2 === 0 || part.length > 4096) return part;
          const displayMode = part.startsWith("$$") || part.startsWith("\\[");
          const width = displayMode || part.startsWith("\\") ? 2 : 1;
          return <Formula key={i} {...{ part, width, displayMode }} />;
        })}
    </>
  );
});
function Formula({
  part,
  width,
  displayMode,
}: {
  part: string;
  width: number;
  displayMode: boolean;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const node = ref.current!;
    let current = true;
    loadKatex().then(
      (katex) => {
        if (!current) return;
        try {
          katex.render(part.slice(width, -width), node, {
            displayMode,
            trust: false,
            strict: "error",
            maxSize: 20,
            maxExpand: 500,
            output: "htmlAndMathml",
          });
        } catch {
          node.textContent = part;
        }
      },
      () => {
        if (current) node.textContent = part;
      },
    );
    return () => {
      current = false;
    };
  }, [part, width, displayMode]);
  return <span ref={ref} />;
}
