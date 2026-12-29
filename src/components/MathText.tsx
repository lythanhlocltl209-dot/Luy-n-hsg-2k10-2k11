import React, { useMemo } from 'react';
import katex from 'katex';

interface MathTextProps {
  text: string;
  className?: string;
}

type Segment =
  | { type: 'text'; value: string }
  | { type: 'inline'; value: string }
  | { type: 'display'; value: string };

function tokenizeMath(input: string): Segment[] {
  const segments: Segment[] = [];
  const regex = /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      segments.push({
        type: 'text',
        value: input.slice(lastIndex, match.index),
      });
    }
    if (match[1] !== undefined) {
      segments.push({ type: 'display', value: match[1].trim() });
    } else if (match[2] !== undefined) {
      segments.push({ type: 'inline', value: match[2].trim() });
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < input.length) {
    segments.push({ type: 'text', value: input.slice(lastIndex) });
  }

  return segments;
}

function renderKatexSafe(tex: string, displayMode: boolean): string {
  try {
    return katex.renderToString(tex, {
      displayMode,
      throwOnError: false,
      strict: false,
      trust: false,
    });
  } catch {
    return '';
  }
}

export const MathText: React.FC<MathTextProps> = ({ text, className = '' }) => {
  const segments = useMemo(() => tokenizeMath(text ?? ''), [text]);

  return (
    <span className={className}>
      {segments.map((seg, idx) => {
        if (seg.type === 'text') {
          const lines = seg.value.split('\n');
          return (
            <React.Fragment key={idx}>
              {lines.map((line, lIdx) => (
                <React.Fragment key={lIdx}>
                  {lIdx > 0 && <br />}
                  {line}
                </React.Fragment>
              ))}
            </React.Fragment>
          );
        }

        if (seg.type === 'display') {
          const html = renderKatexSafe(seg.value, true);
          if (!html) {
            return (
              <span key={idx} className="block my-2 text-center font-mono text-sm text-rose-700">
                {`$$${seg.value}$$`}
              </span>
            );
          }
          return (
            <span
              key={idx}
              className="block w-full overflow-x-auto my-2 py-0.5"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        }

        const html = renderKatexSafe(seg.value, false);
        if (!html) {
          return (
            <span key={idx} className="font-mono text-sm text-rose-700">
              {`$${seg.value}$`}
            </span>
          );
        }
        return (
          <span
            key={idx}
            className="inline-block max-w-full overflow-x-auto align-middle"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        );
      })}
    </span>
  );
};
