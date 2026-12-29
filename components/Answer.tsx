"use client";
import { memo, useRef, useEffect } from "react";
import katex from "katex";
import "katex/contrib/mhchem";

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
  }, [part, width, displayMode]);
  return <span ref={ref} />;
}
