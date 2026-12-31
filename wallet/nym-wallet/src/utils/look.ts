/** The theme and language of the whole app: the wallet and the chat both read them from one place. */
export const themeNames = ['dark', 'gray', 'light'] as const;
export type ThemeName = (typeof themeNames)[number];

export const languages = {
  en: 'English',
  ar: 'العربية',
  es: 'Español',
  zh: '中文',
  ru: 'Русский',
  de: 'Deutsch',
  fr: 'Français',
} as const;
export type Language = keyof typeof languages;

export type Look = { theme?: ThemeName; lang: Language };

const STORAGE_KEY = 'rhenym-look';

const isLanguage = (value: unknown): value is Language => typeof value === 'string' && value in languages;
const isTheme = (value: unknown): value is ThemeName => themeNames.includes(value as ThemeName);

const phoneLanguage = (): Language => {
  const codes = (navigator.languages ?? [navigator.language]).map((tag) => {
    const code = tag.slice(0, 2).toLowerCase();
    return code === 'uk' || code === 'be' ? 'ru' : code;
  });
  return codes.find(isLanguage) ?? 'en';
};

/** On Android the choice lies in a file that the chat's process can read too, elsewhere in the browser storage. */
export const readLook = (): Look => {
  let stored: Partial<Record<keyof Look, unknown>> = {};
  try {
    const json = window.NymAndroid?.look?.() || window.localStorage.getItem(STORAGE_KEY);
    stored = JSON.parse(json || '{}') ?? {};
  } catch {
    // nothing chosen yet
  }
  return {
    theme: isTheme(stored.theme) ? stored.theme : undefined,
    lang: isLanguage(stored.lang) ? stored.lang : phoneLanguage(),
  };
};

export const saveLook = (change: Partial<Look>) => {
  const json = JSON.stringify({ ...readLook(), ...change });
  try {
    window.localStorage.setItem(STORAGE_KEY, json);
  } catch {
    // private mode: the choice lasts until the page is closed
  }
  window.NymAndroid?.setLook?.(json);
};

const locales: Partial<Record<Language, string>> = { zh: 'zh-CN', ar: 'ar-u-nu-latn' };

/** For dates and numbers. */
export const locale = () => {
  const { lang } = readLook();
  return locales[lang] ?? lang;
};
