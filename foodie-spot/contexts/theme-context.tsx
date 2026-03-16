import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';
import { AppColors, AppTheme } from '@/constants/theme';
import { storage } from '@/services/storage';

const THEME_KEY = 'app_theme_override'; // 'light' | 'dark' | null (= system)

interface ThemeContextValue {
    theme: AppTheme;
    isDark: boolean;
    toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
    theme: AppColors.light,
    isDark: false,
    toggleTheme: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
    const systemScheme = useColorScheme();
    const [override, setOverride] = useState<'light' | 'dark' | null>(null);
    const [ready, setReady] = useState(false);

    useEffect(() => {
        storage.getItem<'light' | 'dark'>(THEME_KEY).then((saved) => {
            if (saved) setOverride(saved);
            setReady(true);
        });
    }, []);

    const isDark = override ? override === 'dark' : systemScheme === 'dark';
    const theme = isDark ? AppColors.dark : AppColors.light;

    const toggleTheme = useCallback(() => {
        const next = isDark ? 'light' : 'dark';
        setOverride(next);
        storage.setItem(THEME_KEY, next);
    }, [isDark]);

    if (!ready) {
        return (
            <ThemeContext.Provider value={{ theme, isDark, toggleTheme }}>
                {children}
            </ThemeContext.Provider>
        );
    }

    return (
        <ThemeContext.Provider value={{ theme, isDark, toggleTheme }}>
            {children}
        </ThemeContext.Provider>
    );
}

export const useTheme = () => useContext(ThemeContext);
