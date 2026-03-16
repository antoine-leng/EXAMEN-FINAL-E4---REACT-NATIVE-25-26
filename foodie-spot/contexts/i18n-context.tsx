import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Locale, TranslationKey, translations } from '@/constants/translations';
import { storage } from '@/services/storage';

const LOCALE_KEY = 'app_locale';

interface I18nContextValue {
    locale: Locale;
    t: (key: TranslationKey) => string;
    toggleLocale: () => void;
}

const I18nContext = createContext<I18nContextValue>({
    locale: 'fr',
    t: (key) => key,
    toggleLocale: () => {},
});

export function I18nProvider({ children }: { children: React.ReactNode }) {
    const [locale, setLocale] = useState<Locale>('fr');
    const [ready, setReady] = useState(false);

    useEffect(() => {
        storage.getItem<Locale>(LOCALE_KEY).then((saved) => {
            if (saved && saved in translations) setLocale(saved);
            setReady(true);
        });
    }, []);

    const t = useCallback(
        (key: TranslationKey): string => translations[locale][key] ?? key,
        [locale]
    );

    const toggleLocale = useCallback(() => {
        const next: Locale = locale === 'fr' ? 'en' : 'fr';
        setLocale(next);
        storage.setItem(LOCALE_KEY, next);
    }, [locale]);

    if (!ready) {
        return (
            <I18nContext.Provider value={{ locale, t, toggleLocale }}>
                {children}
            </I18nContext.Provider>
        );
    }

    return (
        <I18nContext.Provider value={{ locale, t, toggleLocale }}>
            {children}
        </I18nContext.Provider>
    );
}

export const useI18n = () => useContext(I18nContext);
