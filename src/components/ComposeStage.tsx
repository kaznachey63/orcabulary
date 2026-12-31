import * as Haptics from 'expo-haptics';
import * as Speech from 'expo-speech';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BackspaceIcon } from './BackspaceIcon';
import { LightbulbIcon } from './LightbulbIcon';
import { SpeakerIcon } from './SpeakerIcon';
import {
  applyHint,
  buildLetterTiles,
  letterRemaining,
} from '../domain/compose';
import type { LetterTile } from '../domain/compose';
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
/** Один размер кружка для всех букв; в ряд помещается до 5, дальше перенос. */
const LETTER_SIZE = 58;
const LETTER_FONT_SIZE = 27;
const BADGE_SIZE = 20;

export function ComposeStage({ word, onSpeak, onSolved }: ComposeStageProps) {
  const { t } = useTranslation();
  const target = word.english;
  const circleSize = LETTER_SIZE;
  const letterFontSize = LETTER_FONT_SIZE;

  const [tiles] = useState(() => buildLetterTiles(target));
  const [selected, setSelected] = useState<string[]>([]);
  const [hintUsed, setHintUsed] = useState(false);
  const [status, setStatus] = useState<ComposeStatus>('editing');
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const solvedRef = useRef(false);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const input = selected.join('');

  function commit(nextSelected: string[], usedHint: boolean): void {
    setSelected(nextSelected);
    const nextInput = nextSelected.join('');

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

  function handleLetter(tile: LetterTile): void {
    if (status === 'correct' || solvedRef.current) return;
    if (letterRemaining(tile, selected) <= 0) return;
    commit([...selected, tile.char], hintUsed);
  }

  function handleBackspace(): void {
    if (status === 'correct' || solvedRef.current) return;
    if (selected.length === 0) return;
    setSelected((previous) => previous.slice(0, -1));
    setStatus('editing');
  }

  function handleHint(): void {
    if (status === 'correct' || solvedRef.current) return;
    const next = applyHint(target, selected, tiles);
    setHintUsed(true);
    commit(next, true);
  }

  return (
    <View style={styles.body}>
      <View style={styles.top}>
        <Text style={styles.russianWord} testID="card-russian">
          {word.russian}
        </Text>
        <Text style={styles.partOfSpeech}>
          {t(`partOfSpeech.${word.partOfSpeech}`)}
        </Text>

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
          {tiles.map((tile) => {
            const remaining = letterRemaining(tile, selected);
            const exhausted = remaining <= 0;
            const badgeSize = BADGE_SIZE;
            return (
              <Pressable
                key={tile.char}
                testID={`letter-${tile.char}`}
                accessibilityRole="button"
                accessibilityLabel={
                  tile.count > 1 ? `${tile.char} ${remaining}` : tile.char
                }
                disabled={exhausted || status === 'correct'}
                onPress={() => handleLetter(tile)}
                style={({ pressed }) => [
                  styles.letterButton,
                  {
                    width: circleSize,
                    height: circleSize,
                    borderRadius: circleSize / 2,
                  },
                  exhausted && styles.letterButtonUsed,
                  pressed && !exhausted && styles.grayButtonPressed,
                ]}
              >
                <Text
                  style={[
                    styles.letterText,
                    { fontSize: letterFontSize },
                    exhausted && styles.letterTextUsed,
                  ]}
                >
                  {tile.char}
                </Text>
                {tile.count > 1 && remaining > 0 && (
                  <View
                    testID={`letter-badge-${tile.char}`}
                    style={[
                      styles.repeatBadge,
                      {
                        width: badgeSize,
                        height: badgeSize,
                        borderRadius: badgeSize / 2,
                        top: -badgeSize * 0.05,
                        right: -badgeSize * 0.05,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.repeatBadgeText,
                        { fontSize: Math.round(badgeSize * 0.62) },
                      ]}
                    >
                      {remaining}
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
    justifyContent: 'flex-end',
  },
  russianWord: {
    fontSize: 42,
    fontWeight: '400',
    color: colors.text,
    textAlign: 'center',
  },
  partOfSpeech: {
    marginTop: spacing.xs,
    marginBottom: spacing.md,
    fontSize: 20,
    fontWeight: '400',
    color: colors.textMuted,
    textAlign: 'center',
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
    fontSize: 22,
    fontWeight: '400',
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
