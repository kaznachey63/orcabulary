import * as Haptics from 'expo-haptics';
import * as Speech from 'expo-speech';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { BackspaceIcon } from './BackspaceIcon';
import { LightbulbIcon } from './LightbulbIcon';
import { SpeakerIcon } from './SpeakerIcon';
import { applyHint, shuffleLetters } from '../domain/compose';
import type { WordRecord } from '../domain/types';
import { colors, radius, spacing } from '../theme';

interface ComposeStageProps {
  word: WordRecord;
  onSpeak: () => void;
  onSolved: (usedHint: boolean) => void;
}

type ComposeStatus = 'editing' | 'correct' | 'wrong';

const SOLVED_DELAY_MS = 600;
const LETTER_GAP = 6;
const MAX_LETTER_SIZE = 76;

/** Размер кружка буквы: крупно, но влезает в ширину карточки (до 5 в ряд). */
function letterCircleSize(count: number, screenWidth: number): number {
  const available = screenWidth - spacing.sm * 2 - spacing.lg * 2;
  const rows = count > 5 ? Math.ceil(count / 5) : 1;
  const columns = Math.ceil(count / rows);
  const fit = Math.floor(
    (available - LETTER_GAP * (columns - 1)) / Math.max(1, columns),
  );
  return Math.max(32, Math.min(MAX_LETTER_SIZE, fit));
}

export function ComposeStage({ word, onSpeak, onSolved }: ComposeStageProps) {
  const { t } = useTranslation();
  const { width: screenWidth } = useWindowDimensions();
  const target = word.english;
  const circleSize = letterCircleSize(target.length, screenWidth);
  const letterFontSize = Math.round(circleSize * 0.45);

  const [letters] = useState<string[]>(() => shuffleLetters(target));
  const [selected, setSelected] = useState<number[]>([]);
  const [hintUsed, setHintUsed] = useState(false);
  const [status, setStatus] = useState<ComposeStatus>('editing');
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const solvedRef = useRef(false);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const input = selected.map((index) => letters[index] ?? '').join('');

  function commit(nextSelected: number[], usedHint: boolean): void {
    setSelected(nextSelected);
    const nextInput = nextSelected
      .map((index) => letters[index] ?? '')
      .join('');

    if (nextInput.length < target.length) {
      setStatus('editing');
      return;
    }

    if (nextInput === target) {
      if (solvedRef.current) return;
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
        console.error('[ComposeStage] haptics failed', error);
      },
    );
  }

  function handleLetter(index: number): void {
    if (status === 'correct' || solvedRef.current) return;
    if (selected.includes(index)) return;
    commit([...selected, index], hintUsed);
  }

  function handleBackspace(): void {
    if (status === 'correct' || solvedRef.current) return;
    if (selected.length === 0) return;
    setSelected((previous) => previous.slice(0, -1));
    setStatus('editing');
  }

  function handleHint(): void {
    if (status === 'correct' || solvedRef.current) return;
    const next = applyHint(target, selected, letters);
    setHintUsed(true);
    commit(next, true);
  }

  return (
    <View style={styles.body}>
      <View style={styles.top}>
        <Pressable
          testID="audio-button"
          accessibilityRole="button"
          accessibilityLabel={t('study.audio')}
          onPress={onSpeak}
          style={({ pressed }) => [
            styles.audioButton,
            pressed && styles.audioButtonPressed,
          ]}
        >
          <SpeakerIcon size={60} color={colors.white} />
        </Pressable>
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

          <View style={styles.field}>
            <Text
              testID="compose-input"
              style={[
                styles.fieldText,
                status === 'correct' && styles.fieldTextCorrect,
                status === 'wrong' && styles.fieldTextWrong,
              ]}
            >
              {input}
            </Text>
          </View>

          <Pressable
            testID="backspace-button"
            accessibilityRole="button"
            accessibilityLabel={t('study.erase')}
            onPress={handleBackspace}
            style={({ pressed }) => [
              styles.iconButton,
              pressed && styles.grayButtonPressed,
            ]}
          >
            <BackspaceIcon size={28} color={colors.text} />
          </Pressable>
        </View>

        <View style={styles.lettersRow}>
          {letters.map((letter, index) => {
            const used = selected.includes(index);
            const repeatCount = letters.filter((item) => item === letter).length;
            const badgeSize = Math.max(16, Math.round(circleSize * 0.34));
            return (
              <Pressable
                key={index}
                testID={`letter-${index}`}
                accessibilityRole="button"
                accessibilityLabel={
                  repeatCount > 1 ? `${letter} ${repeatCount}` : letter
                }
                disabled={used || status === 'correct'}
                onPress={() => handleLetter(index)}
                style={({ pressed }) => [
                  styles.letterButton,
                  {
                    width: circleSize,
                    height: circleSize,
                    borderRadius: circleSize / 2,
                  },
                  used && styles.letterButtonUsed,
                  pressed && !used && styles.grayButtonPressed,
                ]}
              >
                <Text
                  style={[
                    styles.letterText,
                    { fontSize: letterFontSize },
                    used && styles.letterTextUsed,
                  ]}
                >
                  {letter}
                </Text>
                {repeatCount > 1 && (
                  <View
                    testID={`letter-badge-${index}`}
                    style={[
                      styles.repeatBadge,
                      {
                        width: badgeSize,
                        height: badgeSize,
                        borderRadius: badgeSize / 2,
                        top: -badgeSize * 0.05,
                        right: -badgeSize * 0.05,
                      },
                      used && styles.letterButtonUsed,
                    ]}
                  >
                    <Text
                      style={[
                        styles.repeatBadgeText,
                        { fontSize: Math.round(badgeSize * 0.62) },
                      ]}
                    >
                      {repeatCount}
                    </Text>
                  </View>
                )}
              </Pressable>
            );
          })}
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
  top: {
    flex: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottom: {
    flex: 2,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: spacing.sm,
  },
  audioButton: {
    width: 92,
    height: 92,
    borderRadius: radius.circle,
    backgroundColor: colors.pink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  audioButtonPressed: {
    backgroundColor: colors.pinkPressed,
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
  field: {
    flex: 1,
    height: 52,
    borderRadius: radius.button,
    backgroundColor: colors.button,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  fieldText: {
    fontSize: 28,
    fontWeight: '500',
    color: colors.buttonText,
    letterSpacing: 1,
    textAlign: 'center',
  },
  fieldTextCorrect: {
    color: colors.success,
  },
  fieldTextWrong: {
    color: colors.danger,
  },
  lettersRow: {
    marginTop: 20,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: LETTER_GAP,
  },
  letterButton: {
    backgroundColor: colors.button,
    alignItems: 'center',
    justifyContent: 'center',
  },
  letterButtonUsed: {
    opacity: 0.3,
  },
  letterText: {
    fontWeight: '400',
    color: colors.text,
  },
  letterTextUsed: {
    color: colors.textMuted,
  },
  repeatBadge: {
    position: 'absolute',
    backgroundColor: colors.pink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  repeatBadgeText: {
    fontWeight: '700',
    color: colors.white,
  },
});
