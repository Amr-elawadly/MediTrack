import React, { createContext, useCallback, useEffect, useMemo, useRef } from 'react';
import { I18nManager } from 'react-native';
import { translate } from '../i18n';
import { useAppTheme } from '../hooks/useAppTheme';
import { useSettings } from '../hooks/useSettings';

export const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const { settings, updateSettings } = useSettings();
  const { runLanguageTransition } = useAppTheme();
  const language = settings.language === 'ar' ? 'ar' : 'en';
  const reopenDrawerAfterFlipRef = useRef(false);

  // Keep native I18nManager fixed to LTR so our explicit runtime RTL helpers
  // and NavigationContainer direction prop control layout flips cleanly without requiring an app restart.
  useEffect(() => {
    try {
      if (I18nManager.isRTL) {
        I18nManager.allowRTL(false);
        I18nManager.forceRTL(false);
      }
    } catch (_err) {
      // Safe no-op on environments where I18nManager constants are immutable
    }
  }, []);

  const setLanguage = useCallback(
    (nextLang, options = {}) => {
      const normalized = nextLang === 'ar' ? 'ar' : 'en';
      if (normalized === language) return;
      reopenDrawerAfterFlipRef.current = Boolean(options?.keepDrawerOpen);
      const applyChange = () => updateSettings({ language: normalized });
      if (runLanguageTransition) {
        runLanguageTransition(applyChange, normalized === 'ar' ? 'rtl' : 'ltr');
      } else {
        applyChange();
      }
    },
    [language, updateSettings, runLanguageTransition]
  );

  const consumeReopenDrawerAfterFlip = useCallback(() => {
    const shouldReopen = reopenDrawerAfterFlipRef.current;
    reopenDrawerAfterFlipRef.current = false;
    return shouldReopen;
  }, []);

  const toggleLanguage = useCallback(() => {
    setLanguage(language === 'ar' ? 'en' : 'ar');
  }, [language, setLanguage]);

  const value = useMemo(() => {
    const isRTL = language === 'ar';
    return {
      language,
      isRTL,
      direction: isRTL ? 'rtl' : 'ltr',
      setLanguage,
      toggleLanguage,
      consumeReopenDrawerAfterFlip,
      t: (key, vars) => translate(language, key, vars),
      rowStyle: { flexDirection: isRTL ? 'row-reverse' : 'row' },
      textStyle: {
        textAlign: isRTL ? 'right' : 'left',
        writingDirection: isRTL ? 'rtl' : 'ltr',
      },
      alignStart: { alignItems: isRTL ? 'flex-end' : 'flex-start' },
      chevronForward: isRTL ? 'chevron-back' : 'chevron-forward',
      chevronBack: isRTL ? 'arrow-forward' : 'arrow-back',
    };
  }, [language, setLanguage, toggleLanguage, consumeReopenDrawerAfterFlip]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}
