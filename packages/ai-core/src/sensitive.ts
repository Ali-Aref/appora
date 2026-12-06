import type { SensitiveFinding } from './schemas';

function luhnValid(value: string): boolean {
  const digits = value.replace(/\D/g, '');
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let double = false;
  for (let index = digits.length - 1; index >= 0; index -= 1) {
    let digit = Number(digits[index]);
    if (double) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    double = !double;
  }
  return sum % 10 === 0;
}

function preview(value: string): string {
  const compact = value.replace(/\s+/g, ' ').trim();
  if (compact.length <= 4) return '••••';
  return `${'•'.repeat(Math.min(12, compact.length - 4))}${compact.slice(-4)}`;
}

const patterns: {
  kind: SensitiveFinding['kind'];
  severity: SensitiveFinding['severity'];
  expression: RegExp;
  advice: string;
  validate?: (value: string) => boolean;
}[] = [
  {
    kind: 'email',
    severity: 'warning',
    expression: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    advice: 'Blur or replace the email address before exporting a public screenshot.',
  },
  {
    kind: 'iban',
    severity: 'high',
    expression: /\b[A-Z]{2}\d{2}(?:[ ]?[A-Z0-9]{4}){3,7}[ ]?[A-Z0-9]{0,4}\b/gi,
    advice: 'Account identifiers should be redacted from marketing captures.',
  },
  {
    kind: 'card',
    severity: 'high',
    expression: /\b(?:\d[ -]*?){13,19}\b/g,
    advice: 'A card-like number was detected. Verify it and redact the region.',
    validate: luhnValid,
  },
  {
    kind: 'secret',
    severity: 'high',
    expression:
      /\b(?:sk-[A-Za-z0-9_-]{12,}|gh[pousr]_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|Bearer\s+[A-Za-z0-9._-]{16,})\b/g,
    advice:
      'Looks like an API key or bearer token. Remove it and rotate the credential if it was real.',
  },
  {
    kind: 'url-with-token',
    severity: 'high',
    expression: /https?:\/\/[^\s?]+\?[^\s]*(?:token|key|secret|password)=[^&\s]+/gi,
    advice: 'A URL contains a credential-like query parameter. Redact the full query string.',
  },
  {
    kind: 'phone',
    severity: 'warning',
    expression:
      /(?<!\d)(?:\+\d{1,3}[ .-]?)?(?:\(\d{2,4}\)[ .-]?)?\d{3,4}[ .-]\d{3,4}(?:[ .-]\d{2,4})?(?!\d)/g,
    advice:
      'Phone numbers are personal data. Redact them unless the number is a public business line.',
  },
  {
    kind: 'account-number',
    severity: 'warning',
    expression: /(?<!\d)\d{8,12}(?!\d)/g,
    advice: 'A long number can identify an account or order. Confirm it is safe to show.',
  },
];

/**
 * Advisory, regex-based detection. It is intentionally not presented as proof
 * that a capture is safe: text inside pixels still requires a visual review.
 */
export function detectSensitiveInformation(text: string): SensitiveFinding[] {
  const findings: SensitiveFinding[] = [];
  const claimed: { start: number; end: number }[] = [];
  const overlaps = (start: number, end: number) =>
    claimed.some((entry) => start < entry.end && end > entry.start);

  for (const pattern of patterns) {
    pattern.expression.lastIndex = 0;
    for (const match of text.matchAll(pattern.expression)) {
      if (match.index === undefined) continue;
      const value = match[0];
      if (value.trim().length < 4) continue;
      if (pattern.validate && !pattern.validate(value)) continue;
      const start = match.index;
      const end = start + value.length;
      if (overlaps(start, end)) continue;
      claimed.push({ start, end });
      findings.push({
        kind: pattern.kind,
        severity: pattern.severity,
        preview: preview(value),
        start,
        end,
        advice: pattern.advice,
      });
    }
  }
  return findings.sort((a, b) => a.start - b.start).slice(0, 100);
}
