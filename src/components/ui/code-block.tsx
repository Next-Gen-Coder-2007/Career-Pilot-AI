import { useMemo, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { cn } from '@/lib/utils';

interface CodeBlockProps {
  code: string;
  language?: string;
  compact?: boolean;
  className?: string;
}

const KEYWORDS = new Set([
  'const',
  'let',
  'var',
  'function',
  'async',
  'await',
  'return',
  'if',
  'else',
  'elif',
  'for',
  'while',
  'in',
  'of',
  'import',
  'export',
  'from',
  'as',
  'default',
  'type',
  'interface',
  'enum',
  'class',
  'extends',
  'implements',
  'new',
  'try',
  'catch',
  'finally',
  'throw',
  'raise',
  'def',
  'lambda',
  'with',
  'pass',
  'break',
  'continue',
  'switch',
  'case',
  'public',
  'private',
  'protected',
  'static',
  'readonly',
  'void',
  'SELECT',
  'FROM',
  'WHERE',
  'JOIN',
  'LEFT',
  'INNER',
  'ON',
  'GROUP',
  'BY',
  'ORDER',
  'LIMIT',
  'INSERT',
  'INTO',
  'VALUES',
  'UPDATE',
  'SET',
  'DELETE',
  'CREATE',
  'TABLE',
  'INDEX',
  'AND',
  'OR',
  'NOT',
  'NULL',
  'AS',
]);

const LITERALS = new Set(['true', 'false', 'null', 'undefined', 'True', 'False', 'None']);

interface Token {
  text: string;
  colorClass: string;
}

function tokenizeLine(line: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < line.length) {
    // Comments: // or # or --
    if (
      (line[i] === '/' && line[i + 1] === '/') ||
      line[i] === '#' ||
      (line[i] === '-' && line[i + 1] === '-')
    ) {
      tokens.push({ text: line.slice(i), colorClass: 'text-[#64748B] italic' });
      break;
    }

    // Strings: ', ", `
    if (line[i] === "'" || line[i] === '"' || line[i] === '`') {
      const quote = line[i];
      let j = i + 1;
      while (j < line.length) {
        if (line[j] === '\\') {
          j += 2;
          continue;
        }
        if (line[j] === quote) {
          j += 1;
          break;
        }
        j++;
      }
      tokens.push({ text: line.slice(i, j), colorClass: 'text-[#34D399]' });
      i = j;
      continue;
    }

    // Numbers
    if (/\d/.test(line[i]) && (i === 0 || !/[A-Za-z_]/.test(line[i - 1]))) {
      let j = i + 1;
      while (j < line.length && /[\d._]/.test(line[j])) j++;
      tokens.push({ text: line.slice(i, j), colorClass: 'text-[#FBBF24]' });
      i = j;
      continue;
    }

    // Identifiers & Keywords
    if (/[A-Za-z_$]/.test(line[i])) {
      let j = i + 1;
      while (j < line.length && /[A-Za-z0-9_$]/.test(line[j])) j++;
      const word = line.slice(i, j);
      const nextNonSpace = line.slice(j).match(/^\s*\(/);

      let colorClass = 'text-[#F8FAFC]';
      if (KEYWORDS.has(word) || KEYWORDS.has(word.toUpperCase())) {
        colorClass = 'text-[#C084FC] font-medium';
      } else if (LITERALS.has(word)) {
        colorClass = 'text-[#FBBF24]';
      } else if (nextNonSpace) {
        colorClass = 'text-[#22D3EE]';
      } else if (/^[A-Z][A-Za-z0-9_]*$/.test(word)) {
        colorClass = 'text-[#60A5FA]';
      }

      tokens.push({ text: word, colorClass });
      i = j;
      continue;
    }

    // Whitespace
    if (/\s/.test(line[i])) {
      let j = i + 1;
      while (j < line.length && /\s/.test(line[j])) j++;
      tokens.push({ text: line.slice(i, j), colorClass: '' });
      i = j;
      continue;
    }

    // Operators / Punctuation
    tokens.push({ text: line[i], colorClass: 'text-[#94A3B8]' });
    i++;
  }

  return tokens;
}

function detectLanguage(code: string, explicit?: string): string {
  if (explicit?.trim()) return explicit;
  if (/\b(SELECT|INSERT|UPDATE|CREATE TABLE|FROM|WHERE)\b/i.test(code)) return 'SQL';
  if (/\b(def |import |elif |None|True|False)\b/.test(code)) return 'Python';
  if (/\b(interface |type |:\s*(string|number|boolean)|=>)\b/.test(code)) return 'TypeScript';
  if (/\b(const |let |function |async |await )\b/.test(code)) return 'JavaScript';
  return 'Code';
}

export function CodeBlock({ code, language, compact = false, className }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const lines = useMemo(() => code.replace(/\r\n/g, '\n').split('\n'), [code]);
  const tokenizedLines = useMemo(() => lines.map(tokenizeLine), [lines]);
  const langLabel = useMemo(() => detectLanguage(code, language), [code, language]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div
      className={cn(
        'overflow-hidden rounded-xl border border-[#2A2C4E] bg-[#15162B] shadow-[0_12px_30px_-14px_rgba(21,22,43,0.6)]',
        className
      )}
    >
      {/* IDE Window Header */}
      <div className="flex items-center justify-between border-b border-[#2A2C4E] bg-[#1D1F3B] px-3.5 py-2">
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-[#FF5F56]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#FFBD2E]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#27C93F]" />
          </div>
          <span className="rounded-md border border-[#635BFF]/30 bg-[#635BFF]/15 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#22D3EE]">
            {langLabel}
          </span>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium text-[#CBD5E1] transition-colors hover:bg-white/10 hover:text-white"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-[#34D399]" /> Copied
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" /> Copy
            </>
          )}
        </button>
      </div>

      {/* Highlighted Code Body with Line Numbers */}
      <div className={cn('overflow-x-auto font-mono leading-relaxed', compact ? 'p-3 text-xs' : 'p-4 text-[13px]')}>
        <table className="w-full border-collapse">
          <tbody>
            {tokenizedLines.map((tokens, idx) => (
              <tr key={idx} className="hover:bg-white/[0.03]">
                <td className="w-8 select-none pr-4 text-right align-top text-[#52587A] tabular-nums">
                  {idx + 1}
                </td>
                <td className="whitespace-pre text-[#F8FAFC]">
                  {tokens.length === 0
                    ? '\u00A0'
                    : tokens.map((tok, tIdx) => (
                        <span key={tIdx} className={tok.colorClass}>
                          {tok.text}
                        </span>
                      ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
