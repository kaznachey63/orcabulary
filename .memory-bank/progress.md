# Прогресс Orcabulary

Журнал состояния. Обновляется после каждого этапа/фичи.

## Текущее состояние (на 2026-12-28)

- Этап: каркас нулевого этапа реализован (Expo + TypeScript + i18n + SQLite + 2 экрана).
- Ветка `main`, синхронизирована с `origin/main`.
- Проверки: `bun test` — 18/18 pass; `npx tsc --noEmit` — OK; `npx expo export --platform ios` — бандл собирается (663 модуля).

## Что готово

- Expo SDK 58 + React Native 0.88 + TypeScript 6 (strict, noUncheckedIndexedAccess, verbatimModuleSyntax).
- i18n: `i18next` + `react-i18next`, локаль `ru` (`src/i18n/locales/ru.json`).
- Встроенный словарь 100 английских слов (`src/data/dictionary.ts`).
- Чистая логика (`src/domain/learning.ts`) + тесты.
- Хранилище: `expo-sqlite` (`src/storage/sqliteRepository.ts`) + in-memory для тестов.
- Экраны: главный (кнопка «Начать изучать») и карточка (лицо → «Показать» → ответ → «Помню»/«Не помню»), индикатор из 5 сегментов, алерт «Усиленная репетиция» на 5 словах.
- Память: `AGENTS.md` с правилами `codebase-memory-mcp` и `.memory-bank/`.

## В работе / следующие шаги

- Проверить на устройстве/эмуляторе (запуск Expo на Windows/iPhone).
- Усиленный режим (позже), доработки UI по фидбеку.

## Долги / заметки

- Сборка `.ipa` и доставка на iPhone (SideStore/StosVPN) — позже.
- Аудио — нерабочая заглушка по плану.
- Иконка/сплэш — стандартные из шаблона Expo.
