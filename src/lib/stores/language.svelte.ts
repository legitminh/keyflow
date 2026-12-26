import { writePreference } from '../storage.js';
import { language_tags, localized_in, text_in, vietnamese_in, type Language, type Text } from '../language.js';

/**
 * The interface language, a saved preference like the theme. Until the reader chooses one it follows their browser
 * (`KeyflowOptions.language`). Text read through `say`, `localized` and `vietnamese` follows it.
 */
export const language = $state({
  current: 'en' as Language,
  set(next: Language) {
    language.current = next;
    writePreference('language', next);
    apply_language();
  }
});

/** The document's `lang`, for fonts, hyphenation and screen readers. */
export function apply_language() {
  if (typeof document !== 'undefined') document.documentElement.lang = language_tags[language.current];
}

/** The text in the interface language, with `{name}` replaced by `values`. */
export const say = (text: Text | string, values?: Record<string, string | number>) => text_in(language.current, text, values);
/** Copy written once a language (an object of strings, lists or nested objects) in the interface language. */
export const localized = <T>(copy: { en: T; vi?: T; zh?: T; 'zh-Hant'?: T }) => localized_in(language.current, copy);
/** A Vietnamese word or name in the reader's Vietnamese spelling. */
export const vietnamese = (source: string) => vietnamese_in(language.current, source);
