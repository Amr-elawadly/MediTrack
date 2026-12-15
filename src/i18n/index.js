import en from './en';
import ar from './ar';

export const TRANSLATIONS = {
  en,
  ar,
};

/**
 * Resolves a dot-delimited translation key with optional {{var}} interpolation.
 */
export function translate(language, key, vars = {}) {
  const dict = TRANSLATIONS[language] || TRANSLATIONS.en;
  const fallbackDict = TRANSLATIONS.en;

  const lookup = (source) =>
    key.split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), source);

  let value = lookup(dict);
  if (value === undefined) {
    value = lookup(fallbackDict);
  }
  if (typeof value !== 'string') {
    return key;
  }

  return Object.keys(vars).reduce(
    (str, varName) => str.replace(new RegExp(`{{\\s*${varName}\\s*}}`, 'g'), String(vars[varName])),
    value
  );
}
