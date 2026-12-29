import { memo } from "react";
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
          try {
            const html = katex.renderToString(part.slice(width, -width), {
              displayMode,
              trust: false,
              strict: "ignore",
              maxSize: 20,
              maxExpand: 500,
              output: "htmlAndMathml",
            });
            return <span key={i} dangerouslySetInnerHTML={{ __html: html }} />;
          } catch {
            return part;
          }
        })}
    </>
  );
});
