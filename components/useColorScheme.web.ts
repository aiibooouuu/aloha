import { useEffect, useState } from 'react';

export function useColorScheme() {
  const [colorScheme, setColorScheme] = useState<'light' | 'dark'>('dark');

  useEffect(() => {
    const mediaQuery = window.matchMedia(
      '(prefers-color-scheme: dark)',
    );

    const updateColorScheme = () => {
      setColorScheme(mediaQuery.matches ? 'dark' : 'light');
    };

    updateColorScheme();

    mediaQuery.addEventListener('change', updateColorScheme);

    return () => {
      mediaQuery.removeEventListener(
        'change',
        updateColorScheme,
      );
    };
  }, []);

  return colorScheme;
}