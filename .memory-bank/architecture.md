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
- `src/components/SpeakerIcon.tsx` — векторная иконка динамика (`react-native-svg`) для кнопки озвучки.
- `src/components/BackIcon.tsx` — векторный шеврон «назад» для шапки.
- `src/domain/types.ts` — типы (`PartOfSpeech`, `DictionaryEntry`, `WordStatus`, `WordRecord`, `WordProgress`, `ReviewEvent`, `Answer`) и константа `MAX_DIFFICULT_SLOTS = 5`.
- `src/domain/learning.ts` — чистая логика: `pickNextWord`, `markWordLearned`, `markWordDifficult`, `difficultWordIds`, `filledSegments`, `applyAnswer`.
- `src/storage/types.ts` — интерфейс `LearningRepository` (`init`, `getWords`, `getDifficultWordIds`, `recordAnswer`, `markWordsLearned`, `getReviewEvents`).
- `src/storage/migrations.ts` — миграции схемы (`PRAGMA user_version`).
- `src/storage/sqliteRepository.ts` — реализация на `expo-sqlite` (таблицы `words`, `word_progress`, `review_events`).
- `src/storage/memoryRepository.ts` — in-memory реализация для тестов.
- `src/data/dictionary.ts` — встроенный словарь ~100 английских слов (id — UUID, key вида `en:<english>`).
- `src/i18n/index.ts`, `src/i18n/locales/ru.json`, `src/i18n/locales/en.json` — i18n (`i18next` + `react-i18next`); ресурсы `ru` и `en`, базовый/fallback — `ru`; тест проверяет совпадение ключей.
- `src/theme.ts` — цвета, отступы, радиусы.

## 4. Память

- `.memory-bank/architecture.md` — этот файл.
- `.memory-bank/progress.md` — журнал состояния.
- `.memory-bank/current-task.md` — текущее ТЗ.
- Граф кода: `codebase-memory-mcp` (индексируется по мере роста кода).

## 5. Принятые решения

- i18n с самого начала: все строки интерфейса через слой переводов; первый язык — русский.
- Аудио — TTS на устройстве (`expo-speech`, `en-US`, rate 0.9); перед озвучкой `Speech.stop()`, остановка при ответе и уходе с экрана. Иконка кнопки — SVG (`react-native-svg`), а не эмодзи.
- Раскрытая карточка: вертикальные промежутки через flex-распорки `spacerLarge:flex 2` (снаружи) и `spacerSmall:flex 1` (между словами и кнопкой) — слова прижаты ближе к кнопке, масштабируется под любой экран.
- Встроенный словарь 100 английских слов (слово, транскрипция, перевод, часть речи).
- Хранение: контент (`words`) отделён от прогресса (`word_progress`); «Не помню» — статус `difficult` в `word_progress` (не отдельная таблица); журнал ответов — `review_events`. UUID везде как id + `words.key` (`en:<english>`, UNIQUE) для обновления контента, миграции с `PRAGMA user_version`. `expo-crypto` — для `randomUUID()`.
- Сессия идёт по порядку словаря среди слов со статусом `new`; `learned` и `difficult` в основном потоке не показываются.
- Усиленная репетиция (`repetition` в `StudyScreen`), 2 этапа, порядок слов перемешивается на каждом:
  1. «Запоминание слова» (`study.memorizeTitle`): все `difficult` раскрыты, «Продолжить».
  2. «Выберите перевод» (`study.selectTranslation`): англ. + транскрипция + аудио, 6 вариантов 2×3 (`buildTranslationOptions` в `src/domain/quiz.ts`: 5 стабильных дистракторов из смысловой группы `word.group`, добор по части речи). Верный — зелёный (`colors.success`) и через 450 мс переход; неверный — красный (`colors.danger`) + вибрация `expo-haptics`, ждём верный.
  После всех слов — `markWordsLearned`, сброс `difficult`, возврат к новым карточкам.
- Индикаторы: в обычном потоке 5 сегментов (сложные слова); в репетиции 10 = 5 слов × 2 этапа, заполняются по мере прохождения (`ProgressSegments` принимает `total`).
- Словарь: `group` у каждого слова (16 смысловых групп по 6–7 слов); в SQLite `words.semantic_group` (миграция v2); `word.group` в `DictionaryEntry`.
- Шапка: розовый шеврон `BackIcon` absolute слева (`top: -5`), заголовок по центру (высота 34, поднята). Кнопка «назад» возвращает на главный экран. Внизу — «Показать» во всю ширину или две раздельные серые кнопки «Помню»/«Не помню» пополам.
- Сверху по центру заголовок режима: `study.newCard` = «Новая карточка» (позже «Повторение»). «Показать» есть всегда, для любого слова.
- Шрифты: слова 42px вес 400; транскрипция — 22px вес 400 серая (без курсива); часть речи — 20px серая. Заголовок поднят внутри верхнего отступа (высота области прежняя). Кнопки ответов равной ширины (`flexBasis: 0`, `minWidth: 0`), объединены в однубез курсива); часть речи — 20px серая. Заголовок поднят внутри верхнего отступа (высота области прежняя). Кнопки ответов равной ширины (`flexBasis: 0`, `minWidth: 0`), объединены в одну серую группу-пилюлю (`answerGroup`) с белым разделителем.
- Аудио: TTS на устройстве (`expo-speech`), файлы не хранятся.
- На 5-м «Не помню» — `Alert.alert` с заголовком «Усиленная репетиция», по «ОК» запускается репетиция.
- UI — по скриншотам Angry Words Pro (детали в `ROADMAP.md`): русское слово + часть речи до «Показать», английское слово + транскрипция + аудио-кнопка после.
- Тесты — `bun test`; типы — `tsc --noEmit` (в WSL работает, `types: ["bun"]` в tsconfig).
- Основной стек iOS-сборки: Expo; `npx expo export --platform ios` проходит.

- Этап «Собрать слово» (`src/domain/compose.ts`, `src/components/ComposeStage.tsx`, иконки `LightbulbIcon`/`BackspaceIcon`): очередь `ComposeState` (`createComposeState`, `currentComposeTask`, `completeComposeTask`), перемешивание букв `shuffleLetters`, подсказка `applyHint`. Подсказка возвращает слово через `HINT_GAP = 2` карточки без заполнения сегмента; повторы не засчитываются в индикаторы. Индикаторы репетиции 15 = 5×3.
- Этап «Написать слово» (`src/components/TypeStage.tsx`): ввод с клавиатуры (TextInput autoFocus), русское слово + часть речи, подсказка-лампочка, та же очередь/возврат после подсказки (`createComposeState`/`completeComposeTask`), проверка при полном вводе, зелёный/красный/вибрация. `KeyboardAvoidingView` в `StudyScreen` для iOS. Индикаторы репетиции 20 = 5×4.
- Сессия усиленной репетиции: `repetition_session` (id=1, stage, word_ids JSON) в SQLite; `RepetitionStage`/`RepetitionSession` в `domain/types.ts`; `buildRepetitionAtStage` в `StudyScreen`; сохранение на старте/переходах этапов, очистка в `finishRepetition`; при загрузке — возобновление с начала этапа (или авто-старт, если difficult ≥ 5 без сессии). Алерт «Усиленная репетиция» заменён тихим переходом через 900 мс.
- Нижняя панель `BottomTabBar` (Изучение/Настройки/Профиль), экраны `SettingsScreen` (язык, размер репетиции, дневная норма, статистика времени) и `ProfileScreen` (прогресс дневной нормы). `App` хранит настройки, применяет язык через `i18n.changeLanguage`, считает время обучения (AppState + интервал 5 с).
- SQLite: `app_settings` (key/value), `daily_stats` (date, cards, learning_seconds, goal_alert_shown); методы `getSettings/saveSettings/getDailyStats/addDailyCards/addLearningSeconds/markGoalAlertShown/getTotalLearningSeconds`. Дневная норма: +1 за ответ на новой карточке, +N за завершённую репетицию; сброс по локальной дате полночь; алерт о норме один раз в день.
- Темы: `src/theme.ts` (lightColors/darkColors, Palette), `src/themeContext.tsx` (ThemeProvider, useTheme, ThemePreference). Все стили — `makeStyles(colors)` через useMemo.
- Прогресс: `exportProgress`/`importProgress`/`resetProgress` в репозитории; файлы через `expo-file-system`, `expo-sharing`, `expo-document-picker`; формат JSON `orcabulary-progress` v1.
