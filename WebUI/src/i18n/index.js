import { SHARED_EN, SHARED_ES, createSynthI18n, deepMergeLocales } from '@abdsynths/shared/i18n';
import en from './en.js';
import es from './es.js';

const i18n = createSynthI18n({
  en: deepMergeLocales(SHARED_EN, en),
  es: deepMergeLocales(SHARED_ES, es),
}, { storageKey: 'abdemltri.locale', defaultLocale: 'es' });

export const initI18n = (loc) => { i18n.setLocale(loc || i18n.getLocale()); return i18n.getLocale(); };
export const getLocale = () => i18n.getLocale();
export const setLocale = (loc) => i18n.setLocale(loc);
export const t = (key, vars) => i18n.t(key, vars);
