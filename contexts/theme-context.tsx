import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { theme, type ThemeMode, type ThemeTokens } from '@/constants/theme';
import { getStorageItem, setStorageItem, STORAGE_KEYS, type StorageKey } from '@/storage/storage';

type ThemeContextValue = {
mode: ThemeMode;
tokens: ThemeTokens;
setMode: (mode: ThemeMode) => void;
toggleMode: () => void;
};

// Uses STORAGE_KEYS.themeMode if defined in storage.ts, otherwise casts safely to StorageKey
const THEME_STORAGE_KEY = ((STORAGE_KEYS as Record<string, string>).themeMode ??
'aloha:themeMode') as StorageKey;

const ThemeContext = createContext<ThemeContextValue>({
mode: 'dark',
tokens: theme.dark,
setMode: () => {},
toggleMode: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
const [mode, setModeState] = useState<ThemeMode>('dark');

useEffect(() => {
    let cancelled = false;
    const loadSavedTheme = async () => {
    try {
        const saved = await getStorageItem<ThemeMode>(THEME_STORAGE_KEY);
        if (!cancelled && (saved === 'light' || saved === 'dark')) {
        setModeState(saved);
        }
    } catch {
        // Keep default dark mode if storage read fails
    }
    };
    void loadSavedTheme();
    return () => {
    cancelled = true;
    };
}, []);

const setMode = useCallback((nextMode: ThemeMode) => {
    setModeState(nextMode);
    void setStorageItem(THEME_STORAGE_KEY, nextMode);
}, []);

const toggleMode = useCallback(() => {
    setModeState((current) => {
    const next = current === 'dark' ? 'light' : 'dark';
    void setStorageItem(THEME_STORAGE_KEY, next);
    return next;
    });
}, []);

const value = useMemo(
    () => ({
    mode,
    tokens: theme[mode],
    setMode,
    toggleMode,
    }),
    [mode, setMode, toggleMode],
);

return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
return useContext(ThemeContext);
}