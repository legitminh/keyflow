/**
 * Formatted fields: a value is stored as data and shown as text. `format` makes the text shown while the field
 * is not being edited (e.g. `30 s`), `parse` turns what the user typed back into a value when editing ends, and
 * `edit` gives the text to start editing from (by default the formatted text).
 */
export interface Formatter<T> {
  /** Display text for a value, shown while the field is not being edited. */
  format: (value: T) => string;
  /** The value typed text stands for, or `undefined` when it does not parse (the edit then reverts). */
  parse: (text: string) => T | undefined;
  /** Text to edit from on entry; defaults to `format`. */
  edit?: (value: T) => string;
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** A number from typed text, ignoring a trailing `unit` (any case, with or without a space) and accepting `,` as the decimal mark. */
export function parse_number(text: string, unit = ''): number | undefined {
  let trimmed = text.trim();
  if (unit) trimmed = trimmed.replace(new RegExp(`\\s*${escape(unit.trim())}$`, 'i'), '').trim();
  if (trimmed === '') return undefined;
  const number = Number(trimmed.replace(',', '.'));
  return Number.isFinite(number) ? number : undefined;
}

/**
 * A number with a unit: shown as `30 s`, edited as `30`, and typed as `30`, `30s` or `30 s`.
 * `space: false` writes `30s`; `digits` fixes the fraction digits shown.
 */
export function unit_formatter(unit: string, { space = true, digits }: { space?: boolean; digits?: number } = {}): Formatter<number> {
  const show = (value: number) => digits === undefined ? String(value) : value.toFixed(digits);
  return {
    format: (value) => `${show(value)}${space ? ' ' : ''}${unit}`,
    parse: (text) => parse_number(text, unit),
    edit: show
  };
}
