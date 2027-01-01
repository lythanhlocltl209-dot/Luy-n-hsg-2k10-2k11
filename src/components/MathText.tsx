import React, { useMemo } from 'react';
import katex from 'katex';

interface MathTextProps {
  text: string;
  className?: string;
}

type Segment =
  | { type: 'text'; value: string }
  | { type: 'inline'; value: string }
  | { type: 'display'; value: string }
  | { type: 'svg'; value: string }
  | { type: 'img'; src: string };

const EMBEDDED_MEDIA_REGEX =
  /(<svg\b[^>]*>[\s\S]*?<\/svg>)|(<img\b[^>]*?\bsrc\s*=\s*(?:"(data:image\/[^"]+)"|'(data:image\/[^']+)')[^>]*\/?>)/gi;

const SAFE_IMAGE_DATA_URL_REGEX =
  /^data:image\/(?:png|jpe?g|gif|webp|bmp|avif|svg\+xml)(?:;[a-z0-9=+-]+)*,/i;

const DANGEROUS_SVG_TAGS = [
  'script',
  'foreignObject',
  'iframe',
  'object',
  'embed',
  'link',
  'meta',
  'base',
];

function isSafeDataImageUrl(src: string): boolean {
  const trimmed = src.trim();
  return SAFE_IMAGE_DATA_URL_REGEX.test(trimmed);
}

function sanitizeSvgMarkup(rawSvg: string): string {
  const trimmed = rawSvg.trim();
  if (!/^<svg\b/i.test(trimmed)) return '';

  if (typeof DOMParser !== 'undefined') {
    try {
      const parser = new DOMParser();
      const withNs = /\bxmlns\s*=/i.test(trimmed)
        ? trimmed
        : trimmed.replace(/^<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
      const doc = parser.parseFromString(withNs, 'image/svg+xml');
      let root: Element | null = doc.querySelector('parsererror')
        ? null
        : doc.documentElement;
      if (!root || root.tagName.toLowerCase() !== 'svg') {
        const htmlDoc = parser.parseFromString(trimmed, 'text/html');
        root = htmlDoc.body.querySelector('svg');
        if (!root) return '';
      }

      for (const tag of DANGEROUS_SVG_TAGS) {
        const nodes = root.querySelectorAll(tag);
        nodes.forEach((node) => node.remove());
      }

      const allElements = [root, ...Array.from(root.querySelectorAll('*'))];
      for (const el of allElements) {
        const attrs = Array.from(el.attributes);
        for (const attr of attrs) {
          const name = attr.name.toLowerCase();
          const val = attr.value.trim();

          if (name.startsWith('on')) {
            el.removeAttribute(attr.name);
            continue;
          }

          if (name === 'href' || name === 'xlink:href' || name === 'src') {
            const lowerVal = val.replace(/\s+/g, '').toLowerCase();
            if (
              lowerVal.startsWith('javascript:') ||
              lowerVal.startsWith('vbscript:') ||
              lowerVal.startsWith('data:text/html')
            ) {
              el.removeAttribute(attr.name);
            }
            continue;
          }

          if (name === 'style') {
            const lowerStyle = val.toLowerCase();
            if (
              lowerStyle.includes('javascript:') ||
              lowerStyle.includes('expression(') ||
              lowerStyle.includes('@import')
            ) {
              el.removeAttribute(attr.name);
            }
          }
        }

        if (el.tagName.toLowerCase() === 'style' && el.textContent) {
          el.textContent = el.textContent
            .replace(/@import[^;]*;/gi, '')
            .replace(/expression\s*\([^)]*\)/gi, '')
            .replace(/javascript\s*:/gi, '');
        }
      }

      return new XMLSerializer().serializeToString(root);
    } catch {
      return '';
    }
  }

  return trimmed
    .replace(/<(script|foreignObject|iframe|object|embed)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/<(script|foreignObject|iframe|object|embed|link|meta|base)\b[^>]*\/?>/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
}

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

function tokenizeWithEmbeddedMedia(input: string): Segment[] {
  const segments: Segment[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  EMBEDDED_MEDIA_REGEX.lastIndex = 0;

  while ((match = EMBEDDED_MEDIA_REGEX.exec(input)) !== null) {
    if (match.index > lastIndex) {
      const before = input.slice(lastIndex, match.index);
      if (before) {
        segments.push(...tokenizeMath(before));
      }
    }

    if (match[1]) {
      const sanitized = sanitizeSvgMarkup(match[1]);
      if (sanitized) {
        segments.push({ type: 'svg', value: sanitized });
      }
    } else {
      const src = (match[3] ?? match[4] ?? '').trim();
      if (src && isSafeDataImageUrl(src)) {
        segments.push({ type: 'img', src });
      }
    }

    lastIndex = EMBEDDED_MEDIA_REGEX.lastIndex;
  }

  if (lastIndex < input.length) {
    const tail = input.slice(lastIndex);
    if (tail) {
      segments.push(...tokenizeMath(tail));
    }
  }

  return segments;
}

function renderKatexSafe(tex: string, displayMode: boolean): string {
  const normalizedTex = displayMode
    ? tex
        .replace(/\\begin\{align\*?\}/g, '\\begin{aligned}')
        .replace(/\\end\{align\*?\}/g, '\\end{aligned}')
    : tex;
  try {
    return katex.renderToString(normalizedTex, {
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
  const segments = useMemo(() => tokenizeWithEmbeddedMedia(text ?? ''), [text]);

  return (
    <span className={className}>
      {segments.map((seg, idx) => {
        if (seg.type === 'svg') {
          return (
            <div
              key={idx}
              className="my-3 flex justify-center overflow-x-auto [&_svg]:max-w-full [&_svg]:h-auto [&_svg]:bg-white [&_svg]:rounded-lg"
              dangerouslySetInnerHTML={{ __html: seg.value }}
            />
          );
        }

        if (seg.type === 'img') {
          return (
            <img
              key={idx}
              src={seg.src}
              alt="Hình minh họa"
              className="my-3 mx-auto max-w-full h-auto rounded-lg border border-slate-200 bg-white"
              loading="lazy"
            />
          );
        }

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
            dangerouslySetInnerHTML={{ __html: html }}
          />
        );
      })}
    </span>
  );
};
