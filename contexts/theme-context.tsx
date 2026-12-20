
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';


import {
  getStorageItem,
  setStorageItem,
  STORAGE_KEYS,
  type StorageKey,
} from '@/storage/storage';
import {
  theme,
  SEASONAL_THEMES,
  seasonalPalettes,
  isSeasonalThemeId,
  type ThemeMode,
  type ThemeTokens,
  type SeasonalThemeId,
} from '@/constants/theme';
type ThemeContextValue = {
  mode: ThemeMode;
  tokens: ThemeTokens;
  setMode: (mode: ThemeMode) => void;
  toggleMode: () => void;

  seasonalTheme: SeasonalThemeId;
  seasonalConfig: (typeof SEASONAL_THEMES)[SeasonalThemeId];
  setSeasonalTheme: (season: SeasonalThemeId) => void;
};

const THEME_STORAGE_KEY = (
  (STORAGE_KEYS as Record<string, string>).themeMode ??
  'aloha:themeMode'
) as StorageKey;

const SEASONAL_STORAGE_KEY = (
  (STORAGE_KEYS as Record<string, string>).seasonalTheme ??
  'aloha:seasonalTheme'
) as StorageKey;

const ThemeContext = createContext<ThemeContextValue>({
  mode: 'dark',
  tokens: theme.dark,
  setMode: () => {},
  toggleMode: () => {},

  seasonalTheme: 'none',
  seasonalConfig: SEASONAL_THEMES.none,
  setSeasonalTheme: () => {},
});

export function ThemeProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [mode, setModeState] = useState<ThemeMode>('dark');
  const [seasonalTheme, setSeasonalThemeState] =
    useState<SeasonalThemeId>('none');

  useEffect(() => {
    let cancelled = false;

    const loadSavedSettings = async () => {
      try {
        const [savedMode, savedSeason] = await Promise.all([
          getStorageItem<ThemeMode>(THEME_STORAGE_KEY),
          getStorageItem<SeasonalThemeId>(SEASONAL_STORAGE_KEY),
        ]);

        if (cancelled) return;

        if (savedMode === 'light' || savedMode === 'dark') {
          setModeState(savedMode);
        }

        if (isSeasonalThemeId(savedSeason)) {
          setSeasonalThemeState(savedSeason);
        }
      } catch {
        // Keep default appearance if storage loading fails.
      }
    };

    void loadSavedSettings();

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

  const setSeasonalTheme = useCallback(
    (nextSeason: SeasonalThemeId) => {
      setSeasonalThemeState(nextSeason);
      void setStorageItem(SEASONAL_STORAGE_KEY, nextSeason);
    },
    [],
  );

  const value = useMemo(
    () => ({
      mode,
    tokens: seasonalPalettes[seasonalTheme][mode],
      setMode,
      toggleMode,

      seasonalTheme,
      seasonalConfig: SEASONAL_THEMES[seasonalTheme],
      setSeasonalTheme,
    }),
    [mode, setMode, toggleMode, seasonalTheme, setSeasonalTheme],
  );

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
