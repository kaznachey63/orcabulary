import { createContext, useContext, useMemo } from 'react';
import type { ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { darkColors, lightColors } from './theme';
import type { Palette } from './theme';

export type ThemePreference = 'system' | 'light' | 'dark';

interface ThemeValue {
  colors: Palette;
  isDark: boolean;
  preference: ThemePreference;
}

const ThemeContext = createContext<ThemeValue>({
  colors: lightColors,
  isDark: false,
  preference: 'system',
});

export function ThemeProvider({
  preference,
  children,
}: {
  preference: ThemePreference;
  children: ReactNode;
}) {
  const systemScheme = useColorScheme();
  const isDark =
    preference === 'dark' ||
    (preference === 'system' && systemScheme === 'dark');

  const value = useMemo<ThemeValue>(
    () => ({
      colors: isDark ? darkColors : lightColors,
      isDark,
      preference,
    }),
    [isDark, preference],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/** Текущая палитра (светлая/тёмная по настройке темы). */
export function useTheme(): ThemeValue {
  return useContext(ThemeContext);
}
