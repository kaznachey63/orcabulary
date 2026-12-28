# Архитектура Orcabulary

Живая карта модулей, паттернов и принятых решений.
Обновляется по мере появления кода. Источник структурных фактов — граф `codebase-memory-mcp`
(проект `mnt-c-Users-kaznachey-Desktop-develop-orcabulary`, root `/mnt/c/Users/kaznachey/Desktop/develop/orcabulary`).

## 1. Текущее состояние

- Репозиторий: `https://github.com/kaznachey63/orcabulary` (private, `main`).
- Реализован каркас нулевого этапа: Expo SDK 58, React Native 0.88, TypeScript 6, React 19.3.
- Проверки: `bun test` (18 тестов), `npx tsc --noEmit`, `npx expo export --platform ios`.

## 2. Документы проекта

| Файл | Назначение |
|------|------------|
| `AGENTS.md` | правила работы агента, память, git, зафиксированные решения |
| `ROADMAP.md` | план нулевого этапа (базовый рабочий функционал) |
| `PRODUCT_BACKLOG.md` | долгосрочные этапы продукта |
| `vocabulary_app_product_vision.md` | продуктовая концепция (старый формат) |
| `opencode-ios-plan.md` | технический план и ограничения доставки на iPhone |
| `extra/` | справочные материалы из другого проекта (не коммитим) |

## 3. Структура кода

- `index.ts` — точка входа Expo (`registerRootComponent(App)`).
- `App.tsx` — инициализация репозитория, переключение экранов `home` / `study`.
- `src/screens/HomeScreen.tsx` — главный экран: одна розовая кнопка «Начать изучать».
- `src/screens/StudyScreen.tsx` — учебный поток: сегменты, карточка, «Показать», «Помню»/«Не помню», алерт на 5 словах.
- `src/components/ProgressSegments.tsx` — 5 сегментов-индикаторов.
- `src/domain/types.ts` — типы (`PartOfSpeech`, `DictionaryEntry`, `WordRecord`, `Answer`) и константа `MAX_DIFFICULT_SLOTS = 5`.
- `src/domain/learning.ts` — чистая логика: `pickNextWord`, `markWordLearned`, `addDifficultWord`, `filledSegments`, `applyAnswer`.
- `src/storage/types.ts` — интерфейс `LearningRepository`.
- `src/storage/sqliteRepository.ts` — реализация на `expo-sqlite` (таблицы `words`, `difficult_words`).
- `src/storage/memoryRepository.ts` — in-memory реализация для тестов.
- `src/data/dictionary.ts` — встроенный словарь ~100 английских слов.
- `src/i18n/index.ts`, `src/i18n/locales/ru.json` — i18n (`i18next` + `react-i18next`, локаль `ru`).
- `src/theme.ts` — цвета, отступы, радиусы.

## 4. Память

- `.memory-bank/architecture.md` — этот файл.
- `.memory-bank/progress.md` — журнал состояния.
- `.memory-bank/current-task.md` — текущее ТЗ.
- Граф кода: `codebase-memory-mcp` (индексируется по мере роста кода).

## 5. Принятые решения

- i18n с самого начала: все строки интерфейса через слой переводов; первый язык — русский.
- Аудио на нулевом этапе — только нерабочая кнопка-заглушка.
- Встроенный словарь 100 английских слов (слово, транскрипция, перевод, часть речи).
- Локальное состояние: SQLite (`expo-sqlite`); `words.learned` — флаг «изученная», `difficult_words` — накопленные «Не помню».
- Сессия идёт по возрастанию id невыученных слов; «Не помню» слово не выучивает и не повторяется сразу в той же сессии.
- На 5-м «Не помню» — `Alert.alert` с заголовком «Усиленная репетиция», сам режим не запускается.
- UI — по скриншотам Angry Words Pro (детали в `ROADMAP.md`): русское слово + часть речи до «Показать», английское слово + транскрипция + аудио-кнопка после.
- Тесты — `bun test`; типы — `tsc --noEmit` (в WSL работает, `types: ["bun"]` в tsconfig).
- Основной стек iOS-сборки: Expo; `npx expo export --platform ios` проходит.
