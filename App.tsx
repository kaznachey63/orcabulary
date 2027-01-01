import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, AppState, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import './src/i18n';
import i18n from './src/i18n';
import { BottomTabBar } from './src/components/BottomTabBar';
import { DynamicIsland } from './src/components/DynamicIsland';
import type { MainTab } from './src/components/BottomTabBar';
import { filterWordsByCollections } from './src/domain/collections';
import { dueReviewWords } from './src/domain/srs';
import { localDateKey } from './src/domain/stats';
import { DEFAULT_SETTINGS } from './src/domain/types';
import type { AppSettings } from './src/domain/types';
import { AboutScreen } from './src/screens/AboutScreen';
import { CollectionWordsScreen } from './src/screens/CollectionWordsScreen';
import { CollectionsScreen } from './src/screens/CollectionsScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import type { VocabularyMode } from './src/screens/HomeScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { StudyScreen } from './src/screens/StudyScreen';
import { VocabularyScreen } from './src/screens/VocabularyScreen';
import { WordDetailScreen } from './src/screens/WordDetailScreen';
import { createSqliteRepository } from './src/storage/sqliteRepository';
import type { LearningRepository } from './src/storage/types';
import { ThemeProvider, useTheme } from './src/themeContext';
import { SettingsProvider, useSettings } from './src/settingsContext';
import { spacing } from './src/theme';

const TIME_FLUSH_INTERVAL_MS = 5000;

type RootStackParamList = {
  Main: { tab?: MainTab } | undefined;
  Study: undefined;
  About: undefined;
  Vocabulary: { mode: VocabularyMode };
  CollectionWords: { group: string };
  WordDetail: { wordId: string };
};

const Stack = createNativeStackNavigator<RootStackParamList>();

interface MainScreenProps
  extends NativeStackScreenProps<RootStackParamList, 'Main'> {
  repository: LearningRepository;
}

function MainScreen({ navigation, route, repository }: MainScreenProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { settings, onChangeSettings } = useSettings();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<MainTab>('learn');

  useEffect(() => {
    const requested = route.params?.tab;
    if (requested) {
      setTab(requested);
      navigation.setParams({ tab: undefined });
    }
  }, [route.params?.tab, navigation]);

  function showCollectionsAlert(title: string, message: string): void {
    Alert.alert(title, message, [
      { text: t('settings.cancel'), style: 'cancel' },
      {
        text: t('study.openCollectionsShort'),
        onPress: () => setTab('collections'),
      },
    ]);
  }

  function handleStart(): void {
    if (settings.selectedCollections.length === 0) {
      showCollectionsAlert(t('study.noCollections'), t('study.noCollectionsHint'));
      return;
    }
    void (async () => {
      try {
        const [allWords, session] = await Promise.all([
          repository.getWords(),
          repository.getRepetitionSession(),
        ]);
        const scoped = filterWordsByCollections(
          allWords,
          settings.selectedCollections,
        );
        const hasNew = scoped.some((word) => word.status === 'new');
        const hasDue = dueReviewWords(scoped).length > 0;
        const difficult = scoped.filter((word) => word.status === 'difficult');
        const hasSession =
          session !== null &&
          session.wordIds.some((id) =>
            scoped.some((word) => word.id === id && word.status === 'difficult'),
          );
        const canStudy =
          hasNew ||
          hasDue ||
          hasSession ||
          difficult.length >= settings.repetitionSize;
        if (!canStudy) {
          showCollectionsAlert(t('study.allDone'), t('study.allDoneMessage'));
          return;
        }
        navigation.navigate('Study');
      } catch (error) {
        console.error('[App] check words before study failed', error);
        navigation.navigate('Study');
      }
    })();
  }

  return (
    <View style={[styles.flex, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      <View style={styles.flex}>
        <View style={[styles.flex, tab !== 'learn' && styles.hidden]}>
          <HomeScreen
            repository={repository}
            settings={settings}
            active={tab === 'learn'}
            onStart={handleStart}
            onOpenVocabulary={(mode) => navigation.navigate('Vocabulary', { mode })}
          />
        </View>
        <View style={[styles.flex, tab !== 'collections' && styles.hidden]}>
          <CollectionsScreen
            repository={repository}
            settings={settings}
            active={tab === 'collections'}
            onChangeSettings={onChangeSettings}
            onOpenCollection={(group) => navigation.navigate('CollectionWords', { group })}
          />
        </View>
        {tab === 'settings' && (
          <SettingsScreen
            repository={repository}
            settings={settings}
            onChangeSettings={onChangeSettings}
            onOpenAbout={() => navigation.navigate('About')}
          />
        )}
      </View>
      <BottomTabBar active={tab} onChange={setTab} />
    </View>
  );
}

interface StudyScreenWrapperProps
  extends NativeStackScreenProps<RootStackParamList, 'Study'> {
  repository: LearningRepository;
}

function StudyScreenWrapper({ navigation, repository }: StudyScreenWrapperProps) {
  const { colors } = useTheme();
  const { settings } = useSettings();
  const insets = useSafeAreaInsets();

  // Учёт времени обучения: пока открыт учебный экран и приложение активно.
  useEffect(() => {
    let last = Date.now();
    let active = AppState.currentState === 'active';

    const flush = (): void => {
      const now = Date.now();
      const deltaSeconds = Math.floor((now - last) / 1000);
      if (deltaSeconds >= 1) {
        const date = localDateKey(new Date(last));
        last += deltaSeconds * 1000;
        void repository.addLearningSeconds(date, deltaSeconds).catch((error) => {
          console.error('[App] add learning seconds failed', error);
        });
      }
    };

    const interval = setInterval(() => {
      if (active) flush();
    }, TIME_FLUSH_INTERVAL_MS);

    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        active = true;
        last = Date.now();
      } else {
        if (active) flush();
        active = false;
      }
    });

    return () => {
      if (active) flush();
      clearInterval(interval);
      subscription.remove();
    };
  }, [repository]);

  return (
    <View
      style={[
        styles.flex,
        {
          backgroundColor: colors.background,
          paddingTop: insets.top,
          paddingBottom: Math.max(insets.bottom - spacing.lg, spacing.xs),
        },
      ]}
    >
      <StudyScreen
        repository={repository}
        repetitionSize={settings.repetitionSize}
        dailyGoal={settings.dailyGoal}
        selectedCollections={settings.selectedCollections}
        onExit={() => navigation.goBack()}
        onOpenCollections={() =>
          navigation.popTo('Main', { tab: 'collections' })
        }
      />
    </View>
  );
}

interface AboutScreenWrapperProps
  extends NativeStackScreenProps<RootStackParamList, 'About'> {}

function AboutScreenWrapper({ navigation }: AboutScreenWrapperProps) {
  return <AboutScreen onBack={() => navigation.goBack()} />;
}

interface VocabularyScreenWrapperProps
  extends NativeStackScreenProps<RootStackParamList, 'Vocabulary'> {
  repository: LearningRepository;
}

function VocabularyScreenWrapper({
  navigation,
  route,
  repository,
}: VocabularyScreenWrapperProps) {
  const { settings } = useSettings();
  return (
    <VocabularyScreen
      repository={repository}
      mode={route.params.mode}
      selectedCollections={settings.selectedCollections}
      onOpenWord={(wordId) => navigation.navigate('WordDetail', { wordId })}
      onBack={() => navigation.goBack()}
    />
  );
}

interface CollectionWordsScreenWrapperProps
  extends NativeStackScreenProps<RootStackParamList, 'CollectionWords'> {
  repository: LearningRepository;
}

function CollectionWordsScreenWrapper({
  navigation,
  route,
  repository,
}: CollectionWordsScreenWrapperProps) {
  return (
    <CollectionWordsScreen
      repository={repository}
      group={route.params.group}
      onOpenWord={(wordId) => navigation.navigate('WordDetail', { wordId })}
      onBack={() => navigation.goBack()}
    />
  );
}

interface WordDetailScreenWrapperProps
  extends NativeStackScreenProps<RootStackParamList, 'WordDetail'> {
  repository: LearningRepository;
}

function WordDetailScreenWrapper({
  navigation,
  route,
  repository,
}: WordDetailScreenWrapperProps) {
  return (
    <WordDetailScreen
      repository={repository}
      wordId={route.params.wordId}
      onBack={() => navigation.goBack()}
    />
  );
}

interface AppContentProps {
  repository: LearningRepository;
  ready: boolean;
  failed: boolean;
}

function AppContent({ repository, ready, failed }: AppContentProps) {
  const { t } = useTranslation();
  const { colors, isDark } = useTheme();

  if (failed) {
    return (
      <View style={[styles.centered, { backgroundColor: colors.background }]}>
        <Text style={[styles.errorText, { color: colors.danger }]}>
          {t('error.load')}
        </Text>
      </View>
    );
  }

  if (!ready) {
    return (
      <View style={[styles.centered, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.pink} />
      </View>
    );
  }

  const base = isDark ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...base,
    colors: {
      ...base.colors,
      background: colors.background,
      card: colors.card,
      text: colors.text,
      border: colors.segment,
      primary: colors.pink,
    },
  };

  return (
    <NavigationContainer theme={navigationTheme}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          gestureEnabled: true,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="Main">
          {(props) => <MainScreen {...props} repository={repository} />}
        </Stack.Screen>
        <Stack.Screen name="Study">
          {(props) => <StudyScreenWrapper {...props} repository={repository} />}
        </Stack.Screen>
        <Stack.Screen name="About" component={AboutScreenWrapper} />
        <Stack.Screen name="Vocabulary">
          {(props) => <VocabularyScreenWrapper {...props} repository={repository} />}
        </Stack.Screen>
        <Stack.Screen name="CollectionWords">
          {(props) => <CollectionWordsScreenWrapper {...props} repository={repository} />}
        </Stack.Screen>
        <Stack.Screen name="WordDetail">
          {(props) => <WordDetailScreenWrapper {...props} repository={repository} />}
        </Stack.Screen>
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  const repository = useMemo(() => createSqliteRepository(), []);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function init(): Promise<void> {
      try {
        await repository.init();
        const loaded = await repository.getSettings();
        if (cancelled) return;
        setSettings(loaded);
        if (i18n.language !== loaded.language) {
          void i18n.changeLanguage(loaded.language);
        }
        setReady(true);
      } catch (error) {
        console.error('[App] repository init failed', error);
        if (!cancelled) setFailed(true);
      }
    }

    void init();
    return () => {
      cancelled = true;
    };
  }, [repository]);

  const handleChangeSettings = useCallback(
    (next: AppSettings): void => {
      setSettings(next);
      if (i18n.language !== next.language) {
        void i18n.changeLanguage(next.language);
      }
      void repository.saveSettings(next).catch((error) => {
        console.error('[App] save settings failed', error);
      });
    },
    [repository],
  );

  return (
    <SafeAreaProvider>
      <ThemeProvider preference={settings.theme}>
        <SettingsProvider
          settings={settings}
          onChangeSettings={handleChangeSettings}
        >
          <AppContent repository={repository} ready={ready} failed={failed} />
        </SettingsProvider>
      </ThemeProvider>
      <DynamicIsland />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  hidden: {
    display: 'none',
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  errorText: {
    fontSize: 16,
    textAlign: 'center',
  },
});
