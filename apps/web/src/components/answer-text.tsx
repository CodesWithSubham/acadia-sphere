import type { ReactNode } from "react";

/**
 * Renders model output as plain React nodes (never HTML): paragraphs, bullet/numbered lists, **bold**, `code`,
 * and citation markers like [1] as buttons. Anything else is shown as text, so a hostile answer cannot inject markup.
 */
export function AnswerText({
  text,
  onCite,
}: {
  text: string;
  onCite?: (marker: number) => void;
}) {
  const inline = (s: string, keyBase: string): ReactNode[] => {
    const out: ReactNode[] = [];
    const re = /(\*\*[^*]+\*\*|`[^`]+`|\[(\d{1,2})\])/g;
    let last = 0;
    let m: RegExpExecArray | null;
    let i = 0;
    while ((m = re.exec(s))) {
      if (m.index > last) out.push(s.slice(last, m.index));
      const tok = m[0];
      const key = `${keyBase}-${i++}`;
      if (tok.startsWith("**"))
        out.push(<strong key={key}>{tok.slice(2, -2)}</strong>);
      else if (tok.startsWith("`"))
        out.push(
          <code
            key={key}
            className="rounded bg-surface-2 px-1 py-0.5 text-[0.9em]"
          >
            {tok.slice(1, -1)}
          </code>,
        );
      else {
        const n = Number(m[2]);
        out.push(
          <button
            key={key}
            type="button"
            onClick={() => onCite?.(n)}
            aria-label={`Source ${n}`}
            className="mx-0.5 inline-grid h-[1.15rem] min-w-[1.15rem] -translate-y-0.5 place-items-center rounded bg-brand-soft px-1 text-[11px] font-semibold text-brand-text hover:bg-brand hover:text-brand-ink focus-visible:outline-2 focus-visible:outline-brand"
          >
            {n}
          </button>,
        );
      }
      last = m.index + tok.length;
    }
    if (last < s.length) out.push(s.slice(last));
    return out;
  };

  const blocks = text.replace(/\r\n/g, "\n").split(/\n{2,}/);
  return (
    <div className="space-y-3 text-[15px] leading-relaxed">
      {blocks.map((block, bi) => {
        const lines = block.split("\n").filter((l) => l.trim().length > 0);
        if (lines.length > 0 && lines.every((l) => /^\s*[-*•]\s+/.test(l)))
          return (
            <ul key={bi} className="list-disc space-y-1 pl-5">
              {lines.map((l, li) => (
                <li key={li}>
                  {inline(l.replace(/^\s*[-*•]\s+/, ""), `${bi}-${li}`)}
                </li>
              ))}
            </ul>
          );
        if (lines.length > 0 && lines.every((l) => /^\s*\d+[.)]\s+/.test(l)))
          return (
            <ol key={bi} className="list-decimal space-y-1 pl-5">
              {lines.map((l, li) => (
                <li key={li}>
                  {inline(l.replace(/^\s*\d+[.)]\s+/, ""), `${bi}-${li}`)}
                </li>
              ))}
            </ol>
          );
        return (
          <p key={bi} className="whitespace-pre-wrap">
            {inline(lines.join("\n"), String(bi))}
          </p>
        );
      })}
    </div>
  );
}
