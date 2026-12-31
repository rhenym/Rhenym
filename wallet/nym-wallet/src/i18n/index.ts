import { setDefaultOptions } from 'date-fns';
import { ar, de, enUS, es, fr, ru, zhCN } from 'date-fns/locale';
import { type Language, readLook } from 'src/utils/look';
import { isRightToLeft } from './direction';
import { setDictionary, translate } from './translate';

/**
 * Translates the interface where React elements are created. Text reaches the screen either as a
 * child or as one of the props below, also inside libraries, so no component has to know about it.
 * What must stay as it is, such as the words of a recovery phrase, goes into an element with translate="no".
 * Has to be imported before anything renders.
 */
const TEXT_PROPS = new Set([
  'alt',
  'aria-label',
  'buttonText',
  'description',
  'header',
  'helperText',
  'label',
  'message',
  'okLabel',
  'placeholder',
  'primary',
  'secondary',
  'subHeader',
  'subheader',
  'subtitle',
  'text',
  'title',
  'tooltip',
  'tooltipText',
]);

type Props = Record<string, unknown>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Factory = (...args: any[]) => unknown;

const translateChild = (child: unknown) => (typeof child === 'string' ? translate(child) : child);

const translateProps = (props: Props | null | undefined) => {
  if (!props || props.translate === 'no') return props;
  let result = props;
  const set = (name: string, value: unknown) => {
    if (result === props) result = { ...props };
    result[name] = value;
  };
  Object.keys(props).forEach((name) => {
    const value = props[name];
    if (typeof value === 'string' && (name === 'children' || TEXT_PROPS.has(name))) {
      const translated = translate(value);
      if (translated !== value) set(name, translated);
    } else if (name === 'children' && Array.isArray(value) && value.some((child) => translateChild(child) !== child)) {
      set(name, value.map(translateChild));
    }
  });
  return result;
};

/* eslint-disable @typescript-eslint/no-require-imports, global-require */
const react = require('react') as Record<string, Factory>;
const runtime = require('react/jsx-runtime') as Record<string, Factory>;
/* eslint-enable @typescript-eslint/no-require-imports, global-require */

const { createElement } = react;
react.createElement = (type, props, ...children) =>
  createElement(type, translateProps(props), ...(props?.translate === 'no' ? children : children.map(translateChild)));
['jsx', 'jsxs'].forEach((name) => {
  const create = runtime[name];
  runtime[name] = (type, props, ...rest) => create(type, translateProps(props), ...rest);
});

const dateLocales: Record<Language, Locale> = { ar, de, en: enUS, es, fr, ru, zh: zhCN };

/** Elements that already exist keep their old text, so the caller has to render the page anew. */
export const applyLanguage = (lang: Language = readLook().lang) => {
  setDictionary(lang);
  setDefaultOptions({ locale: dateLocales[lang] });
  document.documentElement.lang = lang;
  document.documentElement.dir = isRightToLeft(lang) ? 'rtl' : 'ltr';
};

applyLanguage();
