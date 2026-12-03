import React from 'react';

interface FormattedTheoryContentProps {
  text: string;
  zenMode?: boolean;
}

function renderInlineNodes(line: string, keyPrefix: string): React.ReactNode[] {
  const tokenRegex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g;
  const parts = line.split(tokenRegex);
  return parts.map((part, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={key} className="font-semibold text-slate-900 dark:text-slate-100">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={key} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={key}
          className="rounded bg-stone-100 dark:bg-zinc-800/90 border border-stone-200/90 dark:border-zinc-700/80 px-1.5 py-0.5 font-mono text-[0.9em] text-[var(--dba-accent-ink)]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    const linkMatch = part.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
    if (linkMatch) {
      return (
        <a
          key={key}
          href={linkMatch[2]}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[var(--dba-accent-ink)] underline hover:opacity-80"
        >
          {linkMatch[1]}
        </a>
      );
    }
    return <React.Fragment key={key}>{part}</React.Fragment>;
  });
}

function parseTableCells(row: string): string[] {
  return row
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

function isTableSeparatorRow(line: string): boolean {
  const cells = parseTableCells(line);
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function getCalloutTone(text: string): {
  container: string;
  accent: string;
} {
  if (/^(?:⚠️|❌|alerta|peligro|cuidado|mal\b)/i.test(text)) {
    return {
      container: 'border-rose-300 dark:border-rose-800/70 bg-rose-50/80 dark:bg-rose-950/25 text-rose-950 dark:text-rose-100',
      accent: 'border-l-4 border-l-rose-500',
    };
  }
  if (/^(?:✅|bien\b|buena pr[aá]ctica|soluci[oó]n)/i.test(text)) {
    return {
      container: 'border-emerald-300 dark:border-emerald-800/70 bg-emerald-50/80 dark:bg-emerald-950/25 text-emerald-950 dark:text-emerald-100',
      accent: 'border-l-4 border-l-emerald-500',
    };
  }
  if (/^(?:💡|🛡️|nota|importante|consejo|tip|recuerda|clave)/i.test(text)) {
    return {
      container: 'border-cyan-300 dark:border-cyan-800/70 bg-cyan-50/80 dark:bg-cyan-950/25 text-slate-900 dark:text-cyan-100',
      accent: 'border-l-4 border-l-cyan-600 dark:border-l-cyan-400',
    };
  }
  return {
    container: 'border-amber-200 dark:border-amber-800/60 bg-amber-50/60 dark:bg-amber-950/20 text-slate-800 dark:text-slate-100',
    accent: 'border-l-4 border-l-[var(--dba-accent)]',
  };
}

export const FormattedTheoryContent: React.FC<FormattedTheoryContentProps> = ({
  text,
  zenMode = false,
}) => {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let paragraphBuf: string[] = [];
  let bulletBuf: string[] = [];
  let orderedBuf: string[] = [];
  let quoteBuf: string[] = [];
  let tableBuf: string[] = [];
  let codeBuf: string[] = [];
  let inCode = false;

  const textSizeClass = zenMode ? 'text-[15px] leading-7' : 'text-sm leading-relaxed';

  const flushParagraph = () => {
    if (paragraphBuf.length === 0) return;
    blocks.push(
      <p key={`p-${blocks.length}`} className={`${textSizeClass} text-slate-700 dark:text-slate-200`}>
        {paragraphBuf.map((line, i) => (
          <React.Fragment key={i}>
            {i > 0 && <br />}
            {renderInlineNodes(line, `p-${blocks.length}-${i}`)}
          </React.Fragment>
        ))}
      </p>
    );
    paragraphBuf = [];
  };

  const flushBullets = () => {
    if (bulletBuf.length === 0) return;
    blocks.push(
      <ul
        key={`ul-${blocks.length}`}
        className={`list-disc pl-5 space-y-1.5 ${textSizeClass} text-slate-700 dark:text-slate-200`}
      >
        {bulletBuf.map((item, i) => (
          <li key={i}>{renderInlineNodes(item, `ul-${blocks.length}-${i}`)}</li>
        ))}
      </ul>
    );
    bulletBuf = [];
  };

  const flushOrdered = () => {
    if (orderedBuf.length === 0) return;
    blocks.push(
      <ol
        key={`ol-${blocks.length}`}
        className={`list-decimal pl-5 space-y-1.5 ${textSizeClass} text-slate-700 dark:text-slate-200`}
      >
        {orderedBuf.map((item, i) => (
          <li key={i}>{renderInlineNodes(item, `ol-${blocks.length}-${i}`)}</li>
        ))}
      </ol>
    );
    orderedBuf = [];
  };

  const flushQuote = () => {
    if (quoteBuf.length === 0) return;
    const joined = quoteBuf.join(' ').trim();
    const tone = getCalloutTone(joined);
    blocks.push(
      <blockquote
        key={`bq-${blocks.length}`}
        className={`rounded-r-xl border px-4 py-3 ${tone.container} ${tone.accent} ${textSizeClass}`}
      >
        {quoteBuf.map((line, i) => (
          <React.Fragment key={i}>
            {i > 0 && <br />}
            {renderInlineNodes(line, `bq-${blocks.length}-${i}`)}
          </React.Fragment>
        ))}
      </blockquote>
    );
    quoteBuf = [];
  };

  const flushTable = () => {
    if (tableBuf.length === 0) return;
    if (tableBuf.length >= 2 && isTableSeparatorRow(tableBuf[1])) {
      const headers = parseTableCells(tableBuf[0]);
      const rows = tableBuf.slice(2).map(parseTableCells);
      blocks.push(
        <div
          key={`tbl-${blocks.length}`}
          className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900/80 shadow-xs"
        >
          <table className="w-full border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800/80">
                {headers.map((h, i) => (
                  <th
                    key={i}
                    className="px-3.5 py-2.5 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap"
                  >
                    {renderInlineNodes(h, `th-${blocks.length}-${i}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
              {rows.map((cells, rIdx) => (
                <tr
                  key={rIdx}
                  className="odd:bg-white even:bg-slate-50/50 dark:odd:bg-slate-900/40 dark:even:bg-slate-800/30"
                >
                  {headers.map((_, cIdx) => (
                    <td
                      key={cIdx}
                      className="px-3.5 py-2.5 text-slate-700 dark:text-slate-200 align-top"
                    >
                      {renderInlineNodes(cells[cIdx] || '', `td-${blocks.length}-${rIdx}-${cIdx}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    } else {
      paragraphBuf.push(...tableBuf);
      flushParagraph();
    }
    tableBuf = [];
  };

  const flushNonCode = () => {
    flushParagraph();
    flushBullets();
    flushOrdered();
    flushQuote();
    flushTable();
  };

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    const trimmed = line.trim();

    if (trimmed.startsWith('```')) {
      flushNonCode();
      if (inCode) {
        blocks.push(
          <pre
            key={`pre-${blocks.length}`}
            className="overflow-x-auto rounded-lg border border-stone-200 dark:border-zinc-700 bg-[#121216] p-3 text-xs font-mono text-amber-200"
          >
            <code>{codeBuf.join('\n')}</code>
          </pre>
        );
        codeBuf = [];
        inCode = false;
      } else {
        inCode = true;
      }
      continue;
    }

    if (inCode) {
      codeBuf.push(line);
      continue;
    }

    if (trimmed === '') {
      flushNonCode();
      continue;
    }

    if (/^(?:-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      flushNonCode();
      blocks.push(<hr key={`hr-${blocks.length}`} className="my-2 border-slate-200 dark:border-slate-800" />);
      continue;
    }

    const legacyHeading = trimmed.match(/^===\s*(.+?)\s*===$/);
    const mdHeading = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (legacyHeading || mdHeading) {
      flushNonCode();
      const titleText = legacyHeading ? legacyHeading[1] : mdHeading![2];
      const level = mdHeading ? mdHeading[1].length : 3;
      const headingClass =
        level <= 2
          ? 'text-base font-bold text-slate-900 dark:text-white pt-2'
          : 'text-sm font-bold text-slate-900 dark:text-amber-300 pt-1.5';
      blocks.push(
        <h3 key={`h-${blocks.length}`} className={headingClass}>
          {renderInlineNodes(titleText, `h-${blocks.length}`)}
        </h3>
      );
      continue;
    }

    if (trimmed.startsWith('|') && trimmed.includes('|', 1)) {
      flushParagraph();
      flushBullets();
      flushOrdered();
      flushQuote();
      tableBuf.push(trimmed);
      continue;
    }

    if (/^>\s?/.test(trimmed)) {
      flushParagraph();
      flushBullets();
      flushOrdered();
      flushTable();
      quoteBuf.push(trimmed.replace(/^>\s?/, ''));
      continue;
    }

    if (/^[•\-*]\s+/.test(trimmed)) {
      flushParagraph();
      flushOrdered();
      flushQuote();
      flushTable();
      bulletBuf.push(trimmed.replace(/^[•\-*]\s+/, ''));
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      flushParagraph();
      flushBullets();
      flushQuote();
      flushTable();
      orderedBuf.push(trimmed.replace(/^\d+\.\s+/, ''));
      continue;
    }

    flushBullets();
    flushOrdered();
    flushQuote();
    flushTable();
    paragraphBuf.push(trimmed);
  }

  flushNonCode();
  if (inCode && codeBuf.length > 0) {
    blocks.push(
      <pre
        key={`pre-${blocks.length}`}
        className="overflow-x-auto rounded-lg border border-stone-200 dark:border-zinc-700 bg-[#121216] p-3 text-xs font-mono text-amber-200"
      >
        <code>{codeBuf.join('\n')}</code>
      </pre>
    );
  }

  return <div className="space-y-3">{blocks}</div>;
};
