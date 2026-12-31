import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  AppState,
  Easing,
  PanResponder,
  SafeAreaView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import './src/i18n';
import i18n from './src/i18n';
import { BottomTabBar } from './src/components/BottomTabBar';
import type { MainTab } from './src/components/BottomTabBar';
import { localDateKey } from './src/domain/stats';
import { DEFAULT_SETTINGS } from './src/domain/types';
import type { AppSettings } from './src/domain/types';
import { HomeScreen } from './src/screens/HomeScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { StudyScreen } from './src/screens/StudyScreen';
import { createSqliteRepository } from './src/storage/sqliteRepository';
import type { LearningRepository } from './src/storage/types';
import { ThemeProvider, useTheme } from './src/themeContext';

const EDGE_SWIPE_WIDTH = 24;
const EDGE_SWIPE_DISTANCE = 60;
const TIME_FLUSH_INTERVAL_MS = 5000;

/** Свайп от левого края экрана вправо — плавный «назад», как в iOS. */
function EdgeSwipeBack({
  onBack,
  children,
}: {
  onBack: () => void;
  children: ReactNode;
}) {
  const { width: screenWidth } = useWindowDimensions();
  const widthRef = useRef(screenWidth);
  widthRef.current = screenWidth;
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;
  const translateX = useRef(new Animated.Value(0)).current;

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: (event) =>
        event.nativeEvent.pageX <= EDGE_SWIPE_WIDTH,
      onMoveShouldSetPanResponder: (_event, gesture) =>
        gesture.x0 <= EDGE_SWIPE_WIDTH &&
        gesture.dx > 8 &&
        Math.abs(gesture.dx) > Math.abs(gesture.dy),
      onPanResponderMove: (_event, gesture) => {
        translateX.setValue(
          Math.max(0, Math.min(widthRef.current, gesture.dx)),
        );
      },
      onPanResponderRelease: (_event, gesture) => {
        const shouldClose =
          gesture.dx >= Math.min(EDGE_SWIPE_DISTANCE, widthRef.current * 0.25) ||
          gesture.vx > 0.4;
        if (shouldClose) {
          Animated.timing(translateX, {
            toValue: widthRef.current,
            duration: 220,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }).start(() => {
            translateX.setValue(0);
            onBackRef.current();
          });
        } else {
          Animated.spring(translateX, {
            toValue: 0,
            speed: 16,
            bounciness: 0,
            useNativeDriver: true,
          }).start();
        }
      },
      onPanResponderTerminate: () => {
        Animated.spring(translateX, {
          toValue: 0,
          speed: 16,
          bounciness: 0,
          useNativeDriver: true,
        }).start();
      },
    }),
  ).current;

  return (
    <Animated.View
      style={[styles.flex, { transform: [{ translateX }] }]}
      {...panResponder.panHandlers}
    >
      {children}
    </Animated.View>
  );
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
  const [tab, setTab] = useState<MainTab>('learn');
  const [studying, setStudying] = useState(false);

  // Учёт времени обучения: пока открыт учебный экран и приложение активно.
  useEffect(() => {
    if (!studying) return;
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
  }, [repository, studying]);

  let content: ReactNode;
  if (failed) {
    content = (
      <View style={[styles.centered, { backgroundColor: colors.background }]}>
        <Text style={[styles.errorText, { color: colors.danger }]}>
          {t('error.load')}
        </Text>
      </View>
    );
  } else if (!ready) {
    content = (
      <View style={[styles.centered, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.pink} />
      </View>
    );
  } else if (studying) {
    content = (
      <EdgeSwipeBack onBack={() => setStudying(false)}>
        <StudyScreen
          repository={repository}
          repetitionSize={settings.repetitionSize}
          dailyGoal={settings.dailyGoal}
          onExit={() => setStudying(false)}
        />
      </EdgeSwipeBack>
    );
  } else {
    content = (
      <View style={[styles.flex, { backgroundColor: colors.background }]}>
        <View style={styles.flex}>
          {tab === 'learn' ? (
            <HomeScreen onStart={() => setStudying(true)} />
          ) : tab === 'settings' ? (
            <SettingsScreen
              repository={repository}
              settings={settings}
              onChangeSettings={onChangeSettings}
            />
          ) : (
            <ProfileScreen repository={repository} settings={settings} />
          )}
        </View>
        <BottomTabBar active={tab} onChange={setTab} />
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      {content}
    </SafeAreaView>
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
    <ThemeProvider preference={settings.theme}>
      <AppContent
        repository={repository}
        settings={settings}
        ready={ready}
        failed={failed}
        onChangeSettings={handleChangeSettings}
      />
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  safe: {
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
