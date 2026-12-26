// quốc ngữ ↔ siêw việt, by rule. Copied from the siêw việt keyboard (legitminh/vietmoi, Design/orthography.ts),
// which owns the rules and their tests: change it there, then copy it here unchanged below this note.
//
// Both spellings are read into the same five sounds (initial, /w/ onglide, main vowel, final, tone)
// and written out again, so nothing here is a word list and the same text always converts the same way.
// The sounds and the quốc ngữ spelling rules are those of the keyboard's core (Sources/Core/PhoneticBasis.swift, StandardVietnamese.swift and TypedVietnamese.swift).
//
// The web interface (Web/UI) and scripts/sieuviet-copy.mjs import this one file. It has no imports.
// After editing it run `pnpm test:orthography` in Web/UI and scripts/generate-design.py.
// Never write siêw việt text by hand: write quốc ngữ and convert it.

/** One syllable as sounds, named by their siêw việt letters. */
export interface Syllable {
  /** b c ch d đ f g h kh l m n ng nh p r s t th tr v x z, or "" for none. */
  initial: string;
  /** The /w/ before the main vowel (hoa → hwa). */
  onglide: boolean;
  /** a ă â e ê i iê o oo ô ơ u uô ư ươ. */
  vowel: string;
  /** c ch m n ng nh p t, the offglides w and i, or "" for none. */
  final: string;
  /** 0 ngang, 1 sắc, 2 huyền, 3 hỏi, 4 ngã, 5 nặng. */
  tone: number;
}

const toneMarks = ['', '́', '̀', '̉', '̃', '̣'];
const nfc = (text: string) => text.normalize('NFC');
const vowelLetters = new Set([...'aăâeêiyoôơuư']);

/** The letters without their tone, and the tone; null when a word carries more than one. */
function splitTone(word: string): { letters: string; tone: number } | null {
  let tone = 0, letters = '';
  for (const mark of word.normalize('NFD')) {
    const index = toneMarks.indexOf(mark);
    if (index < 1) { letters += mark; continue; }
    if (tone) return null;
    tone = index;
  }
  return { letters: nfc(letters), tone };
}
/** The main vowel with its tone mark: on the second letter of iê yê uô ươ oo, else on the first. */
function markVowel(vowel: string, tone: number) {
  const anchor = ['iê', 'yê', 'uô', 'ươ', 'oo'].includes(vowel) ? 1 : 0;
  return nfc(vowel.slice(0, anchor + 1) + toneMarks[tone] + vowel.slice(anchor + 1));
}
const longestFirst = (list: string[]) => [...list].sort((a, b) => b.length - a.length);

// --- siêw việt: one letter (or fixed pair) for each sound ---

const soundInitials = longestFirst(['b', 'c', 'ch', 'd', 'đ', 'f', 'g', 'h', 'kh', 'l', 'm', 'n', 'ng', 'nh', 'p', 'r', 's', 't', 'th', 'tr', 'v', 'x', 'z']);
const soundVowels = longestFirst(['a', 'ă', 'â', 'e', 'ê', 'i', 'iê', 'o', 'oo', 'ô', 'ơ', 'u', 'uô', 'ư', 'ươ']);
const soundFinals = ['', 'c', 'ch', 'm', 'n', 'ng', 'nh', 'p', 't', 'w', 'i'];
/** The main vowels that can follow the /w/ onglide. */
const roundedVowels = ['a', 'ă', 'â', 'e', 'ê', 'i', 'iê', 'o', 'ơ'];

/** Reads one siêw việt syllable (lowercase), or null when the letters are not one. */
export function readSieuviet(word: string): Syllable | null {
  const split = splitTone(word);
  if (!split) return null;
  const initial = soundInitials.find((onset) => split.letters.startsWith(onset)) ?? '';
  let rest = split.letters.slice(initial.length);
  const onglide = rest.startsWith('w');
  if (onglide) rest = rest.slice(1);
  const vowel = soundVowels.find((entry) => rest.startsWith(entry));
  if (!vowel || (onglide && !roundedVowels.includes(vowel))) return null;
  const final = rest.slice(vowel.length);
  if (!soundFinals.includes(final)) return null;
  return { initial, onglide, vowel, final, tone: split.tone };
}
export function writeSieuviet({ initial, onglide, vowel, final, tone }: Syllable): string {
  return nfc(initial + (onglide ? 'w' : '') + markVowel(vowel, tone) + final);
}

// --- quốc ngữ: the standard spelling ---

const writtenInitials = ['ngh', 'ng', 'nh', 'ch', 'gh', 'gi', 'kh', 'ph', 'th', 'tr', 'qu',
  'b', 'c', 'd', 'đ', 'g', 'h', 'k', 'l', 'm', 'n', 'p', 'r', 's', 't', 'v', 'x'];
const initialSounds: Record<string, string> = { ngh: 'ng', gh: 'g', gi: 'z', k: 'c', qu: 'c', ph: 'f' };
const writtenFinals = ['', 'c', 'ch', 'm', 'n', 'ng', 'nh', 'p', 't'];
/** Written vowels as sounds; a leading w is the onglide. */
const writtenVowels: Record<string, string> = {
  a: 'a', ă: 'ă', â: 'â', e: 'e', ê: 'ê', i: 'i', y: 'i', o: 'o', oo: 'oo', ô: 'ô', ơ: 'ơ', u: 'u', ư: 'ư',
  iê: 'iê', yê: 'iê', ia: 'iê', uô: 'uô', ua: 'uô', ươ: 'ươ', ưa: 'ươ',
  oa: 'wa', oă: 'wă', oe: 'we', uâ: 'wâ', uê: 'wê', uơ: 'wơ', uy: 'wi', uyê: 'wiê', uya: 'wiê'
};

/** Reads one quốc ngữ syllable (lowercase, old or new tone placement), or null when the letters are not one. */
export function readQuocNgu(word: string): Syllable | null {
  const split = splitTone(word);
  if (!split) return null;
  const written = writtenInitials.find((onset) => split.letters.startsWith(onset)) ?? '';
  let rest = split.letters.slice(written.length);
  // gi lends its i to the vowel: gì is gi + i, giếng is gi + iê.
  if (written === 'gi' && (!rest || !vowelLetters.has(rest[0]) || rest[0] === 'ê')) rest = `i${rest}`;
  // qu is /kw/ (quá), except before ô, where u belongs to uô (quốc).
  let onglide = written === 'qu';
  if (onglide && rest.startsWith('ô')) { onglide = false; rest = `u${rest}`; }

  let length = 0;
  while (length < rest.length && vowelLetters.has(rest[length])) length++;
  let nucleus = rest.slice(0, length), final = rest.slice(length);
  if (!nucleus || !writtenFinals.includes(final)) return null;
  // A last o, u, i or y after a whole vowel is an offglide: ao, au, ai, ay.
  if (!final && nucleus.length > 1 && 'iyou'.includes(nucleus.at(-1)!) && nucleus !== 'uy' && nucleus !== 'oo' &&
      nucleus.slice(0, -1) in writtenVowels) {
    final = nucleus.at(-1)!;
    nucleus = nucleus.slice(0, -1);
  }
  let vowel = Object.hasOwn(writtenVowels, nucleus) ? writtenVowels[nucleus] : undefined;
  if (!vowel) return null;
  if (vowel.startsWith('w')) {
    if (onglide) return null;
    onglide = true;
    vowel = vowel.slice(1);
  }
  // Before u and y the letter a is the short ă: au and ay, against ao and ai.
  if (vowel === 'a' && (final === 'u' || final === 'y')) vowel = 'ă';
  if (final === 'o' || final === 'u') final = 'w';
  else if (final === 'y') final = 'i';
  const syllable = { initial: initialSounds[written] ?? written, onglide, vowel, final, tone: split.tone };
  return isSpelled(split.letters, syllable) ? syllable : null;
}
const sameY = (letters: string) => letters.replaceAll('y', 'i');
/** Where y is written: alone, in yê and uy, after a and â, and for i after a single consonant (kỳ, lý, mỹ). */
const writtenY = /^(y|yê.*|.*uy.*|.*[aâ]y|(h|k|l|m|s|t|th|v)y)$/;
/** Whether the letters follow the standard spelling, so foreign words (king, they, rio) are left alone.
 *  i and y are free where both are in use: lý/lí, quý/quí, ý/í. */
function isSpelled(letters: string, syllable: Syllable) {
  if (letters === 'cuôc') return true; // cuốc, the hoe, beside quốc (see writeQuocNgu)
  if (letters.includes('y') && !writtenY.test(letters)) return false;
  return sameY(letters) === sameY(splitTone(writeQuocNgu(syllable))!.letters);
}

export function writeQuocNgu({ initial, onglide, vowel: sound, final, tone }: Syllable): string {
  // The one exception that no rule gives: /kuôk/ with sắc is the word quốc (country), not cuốc (hoe).
  if (initial === 'c' && !onglide && sound === 'uô' && final === 'c' && tone === 1) return 'quốc';
  const closed = final !== '';
  let vowel = sound, coda = final;
  if (final === 'w') coda = sound === 'a' || sound === 'e' ? 'o' : 'u';
  else if (final === 'i' && (sound === 'ă' || sound === 'â')) coda = 'y';
  if (sound === 'ă' && (final === 'w' || final === 'i')) vowel = 'a';
  // /k/ and /ŋ/ are written ch and nh after i and ê.
  if (sound === 'ê' || sound === 'i') coda = coda === 'c' ? 'ch' : coda === 'ng' ? 'nh' : coda;

  if (sound === 'iê') vowel = closed ? (onglide || !initial ? 'yê' : 'iê') : onglide ? 'ya' : 'ia';
  else if (sound === 'uô') vowel = closed ? 'uô' : 'ua';
  else if (sound === 'ươ') vowel = closed ? 'ươ' : 'ưa';
  else if (sound === 'i' && (onglide || (!initial && !closed))) vowel = 'y';

  const qu = onglide && initial === 'c';
  const glide = !onglide ? '' : qu || !['a', 'ă', 'e'].includes(sound) ? 'u' : 'o';
  const front = 'eêiy'.includes((glide + vowel)[0]);
  let onset = ({ f: 'ph', z: 'gi' } as Record<string, string>)[initial] ?? initial;
  if (qu) onset = 'q';
  else if (initial === 'c') onset = front ? 'k' : 'c';
  else if (front && (initial === 'g' || initial === 'ng')) onset += 'h';
  else if (initial === 'z' && !glide && vowel[0] === 'i') onset = 'g';
  return nfc(onset + glide + markVowel(vowel, tone) + coda);
}

// --- running text ---

/** Web addresses, {placeholders}, ⟦kept text⟧, then words. Only words of letters alone are syllables. */
const tokens = /https?:\/\/\S+|\{\w+\}|⟦[^⟧]*⟧|[\p{L}\p{M}\p{N}_]+/gu;

function convert(text: string, read: (word: string) => Syllable | null, write: (syllable: Syllable) => string) {
  return nfc(text).replace(tokens, (token) => {
    if (token[0] === '⟦') return token.slice(1, -1);
    if (!/^[\p{L}\p{M}]+$/u.test(token)) return token;
    const lower = token.toLowerCase();
    const syllable = read(lower);
    if (!syllable) return token;
    const result = write(syllable);
    if (token === lower) return result;
    if ([...token].length > 1 && token === token.toUpperCase()) return result.toUpperCase();
    return result[0].toUpperCase() + result.slice(1);
  });
}
/** quốc ngữ text in siêw việt. Anything that is not a Vietnamese syllable stays as it is; ⟦…⟧ keeps its inside. */
export const toSieuviet = (text: string) => convert(text, readQuocNgu, writeSieuviet);
/** siêw việt text in quốc ngữ. Anything that is not a siêw việt syllable stays as it is; ⟦…⟧ keeps its inside. */
export const toQuocNgu = (text: string) => convert(text, readSieuviet, writeQuocNgu);
/** The text without its ⟦…⟧ marks, for showing the source itself. */
export const unmarked = (text: string) => text.replace(/[⟦⟧]/g, '');
