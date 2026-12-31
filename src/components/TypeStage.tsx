import * as Speech from 'expo-speech';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { LightbulbIcon } from './LightbulbIcon';
import { applyHint, buildLetterTiles } from '../domain/compose';
import type { WordRecord } from '../domain/types';
import { radius, spacing } from '../theme';
import type { Palette } from '../theme';
import { useTheme } from '../themeContext';

interface TypeStageProps {
  taskId: number;
  word: WordRecord;
  onSolved: (usedHint: boolean) => void;
}

const SOLVED_DELAY_MS = 600;

export function TypeStage({ taskId, word, onSolved }: TypeStageProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const target = word.english;
  const tiles = useMemo(() => buildLetterTiles(target), [target]);

  const [value, setValue] = useState('');
  const [hintUsed, setHintUsed] = useState(false);
  const [solved, setSolved] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const solvedRef = useRef(false);

  // Компонент и TextInput не размонтируются при смене слова, чтобы клавиатура
  // не слетала: состояние сбрасываем вручную при новом задании.
  useEffect(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    solvedRef.current = false;
    setValue('');
    setHintUsed(false);
    setSolved(false);
  }, [taskId]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  /**
   * Кнопки «Проверить» нет, поэтому неверного ответа не бывает:
   * слово засчитывается только когда введено целиком и совпало с правильным.
   */
  function applyValue(nextValue: string, usedHint: boolean): void {
    if (solvedRef.current) return;
    setValue(nextValue);
    setHintUsed(usedHint);

    if (nextValue.toLowerCase() !== target) return;

    solvedRef.current = true;
    setSolved(true);
    void Speech.stop();
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      onSolved(usedHint);
    }, SOLVED_DELAY_MS);
  }

  function handleChange(next: string): void {
    if (solvedRef.current) return;
    // Клавиатура email-адреса (без строки предсказаний), поэтому оставляем только латинские буквы.
    applyValue(next.replace(/[^a-zA-Z]/g, '').toLowerCase(), hintUsed);
  }

  function handleHint(): void {
    if (solvedRef.current) return;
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
            <LightbulbIcon size={22} color={colors.text} />
          </Pressable>

          <TextInput
            testID="type-input"
            value={value}
            onChangeText={handleChange}
            autoFocus
            autoCapitalize="none"
            autoCorrect={false}
            spellCheck={false}
            smartInsertDelete={false}
            autoComplete="off"
            textContentType="none"
            keyboardType="email-address"
            style={[styles.input, solved && styles.inputCorrect]}
          />
        </View>
      </View>
    </View>
  );
}

function makeStyles(colors: Palette) {
  return StyleSheet.create({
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
    gap: spacing.md,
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
    marginLeft: spacing.sm,
    fontSize: 30,
    fontWeight: '400',
    color: colors.buttonText,
    textAlign: 'center',
    paddingVertical: 0,
  },
  inputCorrect: {
    color: colors.success,
  },
});
}
