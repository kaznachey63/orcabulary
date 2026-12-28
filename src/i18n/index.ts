import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import ru from './locales/ru.json';

export const DEFAULT_LANGUAGE = 'ru';

void i18n.use(initReactI18next).init({
  resources: {
    ru: { translation: ru },
  },
  lng: DEFAULT_LANGUAGE,
  fallbackLng: 'ru',
  interpolation: {
    escapeValue: false,
  },
  react: {
    useSuspense: false,
  },
});

export default i18n;
