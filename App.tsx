import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  PanResponder,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import './src/i18n';
import { HomeScreen } from './src/screens/HomeScreen';
import { StudyScreen } from './src/screens/StudyScreen';
import { createSqliteRepository } from './src/storage/sqliteRepository';
import { colors } from './src/theme';

type Screen = 'home' | 'study';

const EDGE_SWIPE_WIDTH = 24;
const EDGE_SWIPE_DISTANCE = 60;

/** Свайп от левого края экрана вправо — «назад» (выход из открытого экрана). */
function EdgeSwipeBack({
  onBack,
  children,
}: {
  onBack: () => void;
  children: ReactNode;
}) {
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: (event) =>
        event.nativeEvent.pageX <= EDGE_SWIPE_WIDTH,
      onMoveShouldSetPanResponder: (_event, gesture) =>
        gesture.x0 <= EDGE_SWIPE_WIDTH &&
        gesture.dx > 12 &&
        Math.abs(gesture.dx) > Math.abs(gesture.dy),
      onPanResponderRelease: (_event, gesture) => {
        if (
          gesture.dx >= EDGE_SWIPE_DISTANCE &&
          Math.abs(gesture.dx) > Math.abs(gesture.dy)
        ) {
          onBackRef.current();
        }
      },
    }),
  ).current;

  return (
    <View style={styles.flex} {...panResponder.panHandlers}>
      {children}
    </View>
  );
}

export default function App() {
  const { t } = useTranslation();
  const repository = useMemo(() => createSqliteRepository(), []);
  const [screen, setScreen] = useState<Screen>('home');
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function init(): Promise<void> {
      try {
        await repository.init();
        if (!cancelled) setReady(true);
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

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />
      {failed ? (
        <View style={styles.centered}>
          <Text style={styles.errorText}>{t('error.load')}</Text>
        </View>
      ) : !ready ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.pink} />
        </View>
      ) : screen === 'home' ? (
        <HomeScreen onStart={() => setScreen('study')} />
      ) : (
        <EdgeSwipeBack onBack={() => setScreen('home')}>
          <StudyScreen repository={repository} onExit={() => setScreen('home')} />
        </EdgeSwipeBack>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  errorText: {
    fontSize: 16,
    color: colors.danger,
    textAlign: 'center',
  },
});
