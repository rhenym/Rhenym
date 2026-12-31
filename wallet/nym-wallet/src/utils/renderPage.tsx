import React from 'react';
import { createRoot } from 'react-dom/client';
import { applyLanguage } from 'src/i18n';
import { type Language, readLook, saveLook } from './look';

let shown: Language;
let show: (lang: Language) => void = () => undefined;

const switchTo = (lang: Language) => {
  if (lang === shown) return;
  applyLanguage(lang);
  show(lang);
};

export const setLanguage = (lang: Language) => {
  saveLook({ lang });
  switchTo(lang);
};

/**
 * Mounts a page. Another language mounts it from scratch, because its texts are translated while the
 * elements are being created. `beforeSwitch` puts away what cannot survive that.
 */
export const renderPage = (page: React.ReactNode, beforeSwitch?: () => void) => {
  const elem = document.getElementById('root');
  if (!elem) return;
  const root = createRoot(elem);
  const render = (lang: Language) => {
    shown = lang;
    root.render(<React.Fragment key={lang}>{page}</React.Fragment>);
  };
  show = (lang) => {
    beforeSwitch?.();
    render(lang);
  };
  render(readLook().lang);
  // the language may have been changed in the chat
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) switchTo(readLook().lang);
  });
};
