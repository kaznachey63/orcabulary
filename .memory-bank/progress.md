# Прогресс Orcabulary

Журнал состояния. Обновляется после каждого этапа/фичи.

## Текущее состояние (на 2026-12-29)

- Этап: нулевой этап работает; переделано хранение (контент/прогресс/журнал), UI-правки по фидбеку.
- Ветка `main`.
- Проверки: `bun test` — 20/20 pass; `npx tsc --noEmit` — OK; `npx expo export --platform ios` — OK.

## Что готово

- Expo SDK 58 + React Native 0.88 + TypeScript 6 (strict, noUncheckedIndexedAccess, verbatimModuleSyntax).
- i18n: `i18next` + `react-i18next`, локаль `ru` (`src/i18n/locales/ru.json`).
- Встроенный словарь 100 английских слов (`src/data/dictionary.ts`): id — UUID, `key` — `en:<english>` (UNIQUE, для upsert контента). `expo-crypto` — генерация UUID для событий.
- Хранилище SQLite: миграции (`src/storage/migrations.ts`, `PRAGMA user_version`), таблицы `words` (контент), `word_progress` (статусы `new`/`difficult`/`learned` + даты), `review_events` (журнал ответов). `memoryRepository` — для тестов.
- Логика: обычный поток берёт только `new`; «Помню» → `learned`, «Не помню» → `difficult` (в обычный поток не возвращается); на 5-м «Не помню» — алерт «Усиленная репетиция».
- UI: карточка, кнопка «←» слева от «Показать», слова на раскрытой карточке прижаты к кнопке аудио; иконка динамика — SVG (`react-native-svg`).
- Аудио: розовая кнопка озвучивает английское слово через TTS (`expo-speech`, `en-US`).

## В работе / следующие шаги

- Проверить озвучку на устройстве (голос/скорость).
- Усиленный режим (позже): разбор очереди `difficult`.
- Проверить на устройстве (Expo).

## Долги / заметки

- Сборка `.ipa` и доставка на iPhone (SideStore/StosVPN) — позже.
- Миграция v1 пересоздаёт dev-БД (старые `words`/`difficult_words` удаляются), прогресс нулевого этапа не переносится.
- Иконка/сплэш — стандартные из шаблона Expo.
