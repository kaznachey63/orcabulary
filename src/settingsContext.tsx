import { createContext, useContext } from 'react';
import type { ReactNode } from 'react';

import { DEFAULT_SETTINGS } from './domain/types';
import type { AppSettings } from './domain/types';

interface SettingsValue {
  settings: AppSettings;
  onChangeSettings: (next: AppSettings) => void;
}

const SettingsContext = createContext<SettingsValue>({
  settings: DEFAULT_SETTINGS,
  onChangeSettings: () => {},
});

export function SettingsProvider({
  settings,
  onChangeSettings,
  children,
}: SettingsValue & { children: ReactNode }) {
  return (
    <SettingsContext.Provider value={{ settings, onChangeSettings }}>
      {children}
    </SettingsContext.Provider>
  );
}

/** Настройки через контекст: обновления доходят до экранов навигационного стека. */
export function useSettings(): SettingsValue {
  return useContext(SettingsContext);
}
