import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import './src/i18n';
import { HomeScreen } from './src/screens/HomeScreen';
import { StudyScreen } from './src/screens/StudyScreen';
import { createSqliteRepository } from './src/storage/sqliteRepository';
import { colors } from './src/theme';

type Screen = 'home' | 'study';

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
        <StudyScreen repository={repository} onExit={() => setScreen('home')} />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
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
