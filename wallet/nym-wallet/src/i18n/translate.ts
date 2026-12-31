import type { Language } from 'src/utils/look';
import ar from './lang/ar.json';
import de from './lang/de.json';
import es from './lang/es.json';
import fr from './lang/fr.json';
import ru from './lang/ru.json';
import zh from './lang/zh.json';

/**
 * Dictionaries are keyed by the English text of the interface, so components stay as they are.
 * `{0}` stands for a value; the value itself is translated too when the dictionary knows it.
 */
const dictionaries: Record<Exclude<Language, 'en'>, Record<string, string>> = { ar, de, es, fr, ru, zh };

type Pattern = { match: RegExp; translation: string; weight: number };

let exact: Record<string, string> = {};
let patterns: Pattern[] = [];
let known = new Map<string, string>();
let active = false;

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const setDictionary = (lang: Language) => {
  exact = {};
  patterns = [];
  known = new Map();
  active = lang !== 'en';
  if (lang === 'en') return;
  Object.entries(dictionaries[lang]).forEach(([source, translation]) => {
    if (!/\{\d\}/.test(source)) {
      exact[source] = translation;
      return;
    }
    const parts = source.split(/\{\d\}/);
    patterns.push({
      match: new RegExp(`^${parts.map(escape).join('([^]*?)')}$`),
      translation,
      weight: parts.join('').length,
    });
  });
  patterns.sort((a, b) => b.weight - a.weight);
};

const lookUp = (text: string): string | undefined => {
  if (Object.hasOwn(exact, text)) return exact[text];
  const pattern = patterns.find(({ match }) => match.test(text));
  const values = pattern?.match.exec(text)?.slice(1);
  if (!pattern || !values) return undefined;
  return pattern.translation.replace(/\{(\d)\}/g, (_, i) => lookUp(values[i]) ?? values[i]);
};

/** Returns the text as it is when there is no translation: names, addresses and numbers pass through. */
export const translate = (text: string): string => {
  if (!active || !/[A-Za-z]{2}/.test(text)) return text;
  const cached = known.get(text);
  if (cached !== undefined) return cached;
  const [, before, body, after] = /^(\s*)([^]*?)(\s*)$/.exec(text) as RegExpExecArray;
  const found = lookUp(body.replace(/\s+/g, ' '));
  const result = found === undefined ? text : `${before}${found}${after}`;
  if (known.size > 4000) known.clear();
  known.set(text, result);
  return result;
};
