import { toSieuviet, unmarked } from './orthography.js';

/**
 * Interface languages: `en` English, `zh` Simplified and `zh-Hant` Traditional Chinese, `vi` Vietnamese in quốc ngữ, and
 * `vi-sieuviet` the same Vietnamese in siêw việt. siêw việt is never written by hand: it is the `vi` text converted by rule.
 */
export type Language = 'en' | 'zh' | 'zh-Hant' | 'vi' | 'vi-sieuviet';
export const languages: readonly Language[] = ['en', 'zh', 'zh-Hant', 'vi', 'vi-sieuviet'];
/** Each language named in itself, so a reader finds theirs whatever the interface is in. */
export const language_names: Record<Language, string> = {
  en: 'english', zh: '简体中文', 'zh-Hant': '繁體中文', vi: 'tiếng việt · quốc ngữ', 'vi-sieuviet': 'tiếng việt · siêw việt'
};
/** The page's `lang` attribute; siêw việt is a private-use variant of Vietnamese. */
export const language_tags: Record<Language, string> = { en: 'en', zh: 'zh-Hans', 'zh-Hant': 'zh-Hant', vi: 'vi', 'vi-sieuviet': 'vi-x-sieuviet' };
export const is_language = (value: unknown): value is Language => languages.includes(value as Language);

/** The first of the reader's languages (`navigator.languages`) that Keyflow has, else English. */
export function detect_language(preferred: readonly string[] = typeof navigator === 'undefined' ? [] : navigator.languages ?? [navigator.language]): Language {
  for (const tag of preferred) {
    const lower = tag.toLowerCase();
    if (lower === 'vi-x-sieuviet') return 'vi-sieuviet';
    if (/^zh-(hant|tw|hk|mo)\b/.test(lower)) return 'zh-Hant';
    const base = lower.split('-')[0];
    if (base === 'zh' || base === 'vi' || base === 'en') return base;
  }
  return 'en';
}

/**
 * One piece of text in each written language; English is required. siêw việt comes from `vi`. In `vi`, ⟦…⟧ keeps a quoted
 * quốc ngữ spelling as it is in siêw việt too; in any language, ⟪…⟫ shows the quốc ngữ inside it in siêw việt.
 */
export interface Text { en: string; vi?: string; zh?: string; 'zh-Hant'?: string }

const converted = new Map<string, string>();
/** quốc ngữ text in siêw việt, remembered. Anything that is not a Vietnamese syllable stays as it is. */
export function sieuviet(source: string) {
  let text = converted.get(source);
  if (text === undefined) converted.set(source, text = toSieuviet(source));
  return text;
}
const examples = (source: string) => source.replace(/⟪([^⟫]*)⟫/g, (_, word: string) => `⟦${toSieuviet(word)}⟧`);

/**
 * The text in `language`, with `{name}` replaced by `values`. Missing translations fall back: Traditional to Simplified Chinese,
 * siêw việt to quốc ngữ converted, and anything else to English.
 */
export function text_in(language: Language, text: Text | string, values: Record<string, string | number> = {}): string {
  const entry = typeof text === 'string' ? { en: text } : text;
  const chosen = language === 'vi-sieuviet' ? (entry.vi === undefined ? entry.en : sieuviet(examples(entry.vi)))
    : unmarked(examples((language === 'zh-Hant' ? entry['zh-Hant'] ?? entry.zh : entry[language]) ?? entry.en));
  return chosen.replace(/\{(\w+)\}/g, (whole, name: string) => name in values ? String(values[name]) : whole);
}

/** Copy written once a language, such as a page's strings, in `language`: siêw việt converts every string inside `vi`. */
export function localized_in<T>(language: Language, copy: { en: T; vi?: T; zh?: T; 'zh-Hant'?: T }): T {
  const map = (value: unknown, write: (text: string) => string): unknown => typeof value === 'string' ? write(value)
    : Array.isArray(value) ? value.map((item) => map(item, write))
    : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, item]) => [key, map(item, write)])) : value;
  if (language === 'vi-sieuviet') return copy.vi === undefined ? copy.en : map(copy.vi, (text) => sieuviet(examples(text))) as T;
  if (language === 'vi' && copy.vi !== undefined) return map(copy.vi, (text) => unmarked(examples(text))) as T;
  return (language === 'zh-Hant' ? copy['zh-Hant'] ?? copy.zh : language === 'zh' ? copy.zh : undefined) ?? copy.en;
}

/** A Vietnamese word or name in the chosen Vietnamese spelling: siêw việt when that is the language, else as written. */
export const vietnamese_in = (language: Language, source: string) => language === 'vi-sieuviet' ? sieuviet(source) : source;
