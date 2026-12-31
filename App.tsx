import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, AppState, StyleSheet, Text, View } from 'react-native';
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
import type { MainTab } from './src/components/BottomTabBar';
import { localDateKey } from './src/domain/stats';
import { DEFAULT_SETTINGS } from './src/domain/types';
import type { AppSettings } from './src/domain/types';
import { AboutScreen } from './src/screens/AboutScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { StudyScreen } from './src/screens/StudyScreen';
import { createSqliteRepository } from './src/storage/sqliteRepository';
import type { LearningRepository } from './src/storage/types';
import { ThemeProvider, useTheme } from './src/themeContext';
import { spacing } from './src/theme';

const TIME_FLUSH_INTERVAL_MS = 5000;

type RootStackParamList = {
  Main: undefined;
  Study: undefined;
  About: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

interface MainScreenProps
  extends NativeStackScreenProps<RootStackParamList, 'Main'> {
  repository: LearningRepository;
  settings: AppSettings;
  onChangeSettings: (next: AppSettings) => void;
}

function MainScreen({ navigation, repository, settings, onChangeSettings }: MainScreenProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<MainTab>('learn');

  return (
    <View style={[styles.flex, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      <View style={styles.flex}>
        {tab === 'learn' ? (
          <HomeScreen onStart={() => navigation.navigate('Study')} />
        ) : tab === 'settings' ? (
          <SettingsScreen
            repository={repository}
            settings={settings}
            onChangeSettings={onChangeSettings}
            onOpenAbout={() => navigation.navigate('About')}
          />
        ) : (
          <ProfileScreen repository={repository} settings={settings} />
        )}
      </View>
      <BottomTabBar active={tab} onChange={setTab} />
    </View>
  );
}

interface StudyScreenWrapperProps
  extends NativeStackScreenProps<RootStackParamList, 'Study'> {
  repository: LearningRepository;
  settings: AppSettings;
}

function StudyScreenWrapper({ navigation, repository, settings }: StudyScreenWrapperProps) {
  const { colors } = useTheme();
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
        onExit={() => navigation.goBack()}
      />
    </View>
  );
}

interface AboutScreenWrapperProps
  extends NativeStackScreenProps<RootStackParamList, 'About'> {}

function AboutScreenWrapper({ navigation }: AboutScreenWrapperProps) {
  return <AboutScreen onBack={() => navigation.goBack()} />;
}

interface AppContentProps {
  repository: LearningRepository;
  settings: AppSettings;
  ready: boolean;
  failed: boolean;
  onChangeSettings: (next: AppSettings) => void;
}

function AppContent({
  repository,
  settings,
  ready,
  failed,
  onChangeSettings,
}: AppContentProps) {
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
          {(props) => (
            <MainScreen
              {...props}
              repository={repository}
              settings={settings}
              onChangeSettings={onChangeSettings}
            />
          )}
        </Stack.Screen>
        <Stack.Screen name="Study">
          {(props) => (
            <StudyScreenWrapper
              {...props}
              repository={repository}
              settings={settings}
            />
          )}
        </Stack.Screen>
        <Stack.Screen name="About" component={AboutScreenWrapper} />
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
        <AppContent
          repository={repository}
          settings={settings}
          ready={ready}
          failed={failed}
          onChangeSettings={handleChangeSettings}
        />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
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
