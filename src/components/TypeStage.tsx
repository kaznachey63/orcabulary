import * as Haptics from 'expo-haptics';
import * as Speech from 'expo-speech';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { LightbulbIcon } from './LightbulbIcon';
import { applyHint, buildLetterTiles } from '../domain/compose';
import type { WordRecord } from '../domain/types';
import { colors, radius, spacing } from '../theme';

interface TypeStageProps {
  word: WordRecord;
  onSolved: (usedHint: boolean) => void;
}

type TypeStatus = 'editing' | 'correct' | 'wrong';

const SOLVED_DELAY_MS = 600;

export function TypeStage({ word, onSolved }: TypeStageProps) {
  const { t } = useTranslation();
  const target = word.english;

  const [tiles] = useState(() => buildLetterTiles(target));
  const [value, setValue] = useState('');
  const [hintUsed, setHintUsed] = useState(false);
  const [status, setStatus] = useState<TypeStatus>('editing');
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const solvedRef = useRef(false);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  function applyValue(nextValue: string, usedHint: boolean): void {
    if (solvedRef.current) return;
    setValue(nextValue);
    setHintUsed(usedHint);

    if (nextValue.length < target.length) {
      setStatus('editing');
      return;
    }

    if (nextValue.toLowerCase() === target) {
      solvedRef.current = true;
      setStatus('correct');
      void Speech.stop();
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        onSolved(usedHint);
      }, SOLVED_DELAY_MS);
      return;
    }

    setStatus('wrong');
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
      (error) => {
        console.error('[TypeStage] haptics failed', error);
      },
    );
  }

  function handleChange(next: string): void {
    if (status === 'correct' || solvedRef.current) return;
    applyValue(next, hintUsed);
  }

  function handleHint(): void {
    if (status === 'correct' || solvedRef.current) return;
    const selected = value.split('');
    const next = applyHint(target, selected, tiles);
    applyValue(next.join(''), true);
  }

  return (
    <View style={styles.body}>
      <View style={styles.wordArea}>
        <Text style={styles.russianWord} testID="card-russian">
          {word.russian}
        </Text>
        <Text style={styles.partOfSpeech}>
          {t(`partOfSpeech.${word.partOfSpeech}`)}
        </Text>
      </View>

      <View style={styles.bottom}>
        <View style={styles.inputRow}>
          <Pressable
            testID="hint-button"
            accessibilityRole="button"
            accessibilityLabel={t('study.hint')}
            onPress={handleHint}
            style={({ pressed }) => [
              styles.iconButton,
              pressed && styles.grayButtonPressed,
            ]}
          >
            <LightbulbIcon size={28} color={colors.text} />
          </Pressable>

          <TextInput
            testID="type-input"
            value={value}
            onChangeText={handleChange}
            autoFocus
            autoCapitalize="none"
            autoCorrect={false}
            spellCheck={false}
            autoComplete="off"
            textContentType="none"
            keyboardType="default"
            maxLength={target.length}
            editable={status !== 'correct'}
            onSubmitEditing={Keyboard.dismiss}
            style={[
              styles.input,
              status === 'correct' && styles.inputCorrect,
              status === 'wrong' && styles.inputWrong,
            ]}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  body: {
    flex: 1,
    alignItems: 'center',
  },
  wordArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  russianWord: {
    fontSize: 42,
    fontWeight: '400',
    color: colors.text,
    textAlign: 'center',
  },
  partOfSpeech: {
    marginTop: spacing.xs,
    fontSize: 20,
    fontWeight: '400',
    color: colors.textMuted,
    textAlign: 'center',
  },
  bottom: {
    width: '100%',
    alignItems: 'center',
  },
  inputRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  iconButton: {
    width: 52,
    height: 52,
    borderRadius: radius.button,
    backgroundColor: colors.button,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grayButtonPressed: {
    backgroundColor: colors.buttonPressed,
  },
  input: {
    flex: 1,
    height: 52,
    borderBottomWidth: 1,
    borderBottomColor: colors.pink,
    fontSize: 30,
    fontWeight: '500',
    color: colors.buttonText,
    textAlign: 'center',
    paddingVertical: 0,
  },
  inputCorrect: {
    color: colors.success,
    borderBottomColor: colors.success,
  },
  inputWrong: {
    color: colors.danger,
    borderBottomColor: colors.danger,
  },
});
