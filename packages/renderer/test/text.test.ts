import { describe, expect, it } from 'vitest';
import { detectDirection, wrapText } from '../src/text';

const monospace = (charWidth: number) => (text: string) => [...text].length * charWidth;

describe('wrapText', () => {
  it('wraps on word boundaries without losing spaces', () => {
    const result = wrapText('Track every workout and recovery trend', 120, monospace(10));
    expect(result.lines).toEqual(['Track every', 'workout and', 'recovery', 'trend']);
  });

  it('does not lose words when wrapping', () => {
    const text = 'Track every workout and recovery trend';
    const result = wrapText(text, 90, monospace(10));
    expect(result.lines.join(' ').replace(/\s+/g, ' ').trim()).toBe(text);
    for (const line of result.lines) {
      expect(monospace(10)(line)).toBeLessThanOrEqual(90);
    }
  });

  it('splits long unbroken tokens', () => {
    const result = wrapText('https://example.com/a/very/long/url', 60, monospace(10));
    expect(result.lines.length).toBeGreaterThan(1);
    for (const line of result.lines) {
      expect(monospace(10)(line)).toBeLessThanOrEqual(60);
    }
  });

  it('preserves explicit line breaks', () => {
    const result = wrapText('First line\nSecond line', 200, monospace(10));
    expect(result.lines).toEqual(['First line', 'Second line']);
  });

  it('truncates with an ellipsis at maxLines', () => {
    const result = wrapText('one two three four five six', 40, monospace(10), 2);
    expect(result.truncated).toBe(true);
    expect(result.lines).toHaveLength(2);
    expect(result.lines[1]).toMatch(/…$/);
  });

  it('detects Arabic-script direction', () => {
    expect(detectDirection('سلام دنیا')).toBe('rtl');
    expect(detectDirection('Hello world')).toBe('ltr');
    expect(detectDirection('۲۰۲۶ · ۴۹٬۹۰۰')).toBe('rtl');
    expect(detectDirection('Version 2.0 — 2026')).toBe('ltr');
  });

  it('wraps RTL text by the same measured rules', () => {
    const result = wrapText('درآمد خود را هوشمندانه مدیریت کنید', 200, monospace(10));
    expect(result.lines.length).toBeGreaterThan(1);
    expect(result.lines.join(' ').replace(/\s+/g, ' ').trim()).toBe(
      'درآمد خود را هوشمندانه مدیریت کنید',
    );
  });
});
