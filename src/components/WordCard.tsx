import type { ReactNode } from 'react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Path, Polygon } from 'react-native-svg';

import type { WordRecord } from '../domain/types';
import { radius, spacing } from '../theme';
import type { Palette } from '../theme';
import { useTheme } from '../themeContext';
import { SpeakerIcon } from './SpeakerIcon';

interface WordCardProps {
  word: WordRecord;
  partOfSpeechLabel: string;
  revealed: boolean;
  /** Префикс testID: `card` для изучения, `detail` для просмотра. */
  testIDPrefix: 'card' | 'detail';
  onSpeak: (word: WordRecord) => void;
  onSpeakSentence: (englishSentence: string) => void;
  /** Кнопки внизу карточки. Если не передать — место под них сохраняется пустым. */
  actions?: ReactNode;
}

/**
 * Единая карточка слова: одинаковая вёрстка для изучения и просмотра.
 * Отличаются только заголовок, индикаторы (скрыты) и кнопки (место сохраняется).
 */
export function WordCard({
  word,
  partOfSpeechLabel,
  revealed,
  testIDPrefix,
  onSpeak,
  onSpeakSentence,
  actions,
}: WordCardProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [showExamples, setShowExamples] = useState(false);
  const [revealedExamples, setRevealedExamples] = useState<boolean[]>([]);
  const testID = (name: string): string => `${testIDPrefix}-${name}`;

  return (
    <View style={styles.card}>
      {showExamples ? (
        <View style={styles.examplesBody}>
          <View style={styles.examplesHeader}>
            <Text style={styles.examplesTitle} testID={testID('examples-title')}>
              {t('study.examples')}
            </Text>
          </View>
          <ScrollView
            style={styles.examplesScroll}
            contentContainerStyle={styles.examplesContent}
            showsVerticalScrollIndicator={false}
          >
            {word.examples.length === 0 ? (
              <Text style={styles.examplesEmpty}>{t('study.examplesEmpty')}</Text>
            ) : (
              word.examples.map((example, index) => {
                const isRevealed = revealedExamples[index] === true;
                return (
                  <Pressable
                    key={index}
                    testID={testID(`example-${index}`)}
                    accessibilityRole="button"
                    accessibilityLabel={t('study.audio')}
                    onPress={() => {
                      if (!isRevealed) {
                        setRevealedExamples((prev) => {
                          const next = [...prev];
                          next[index] = true;
                          return next;
                        });
                        return;
                      }
                      onSpeakSentence(example.english);
                    }}
                    style={({ pressed }) => [
                      styles.exampleRow,
                      pressed && styles.examplePressed,
                    ]}
                  >
                    <View style={styles.exampleSpeaker}>
                      {isRevealed ? (
                        <SpeakerIcon size={26} color={colors.pink} />
                      ) : (
                        <ExampleStar size={18} color={colors.pink} />
                      )}
                    </View>
                    <View style={styles.exampleText}>
                      {isRevealed || revealed ? (
                        <>
                          <Text style={styles.exampleEnglish}>{example.english}</Text>
                          <Text style={styles.exampleRussian}>{example.russian}</Text>
                        </>
                      ) : (
                        <Text style={styles.exampleRussian}>{example.russian}</Text>
                      )}
                    </View>
                  </Pressable>
                );
              })
            )}
          </ScrollView>
        </View>
      ) : !revealed ? (
        <View style={styles.faceCenter}>
          <Text style={styles.russianWord} testID={testID('russian')}>
            {word.russian}
          </Text>
          <Text style={styles.partOfSpeech}>{partOfSpeechLabel}</Text>
        </View>
      ) : (
        <View style={styles.revealedBody}>
          <View style={styles.spacerLarge} />

          <View style={styles.revealedTop}>
            <Text style={styles.englishWord} testID={testID('english')}>
              {word.english}
            </Text>
            <Text style={styles.transcription} testID={testID('transcription')}>
              {word.transcription}
            </Text>
          </View>

          <View style={styles.spacerSmall} />

          <Pressable
            testID={testID('audio-button')}
            accessibilityRole="button"
            accessibilityLabel={t('study.audio')}
            onPress={() => onSpeak(word)}
            style={({ pressed }) => [
              styles.audioButton,
              pressed && styles.audioButtonPressed,
            ]}
          >
            <SpeakerIcon size={60} color={colors.white} />
          </Pressable>

          <View style={styles.spacerSmall} />

          <View style={styles.revealedBottom}>
            <Text style={styles.russianWord}>{word.russian}</Text>
            <Text style={styles.partOfSpeech}>{partOfSpeechLabel}</Text>
          </View>

          <View style={styles.spacerLarge} />
        </View>
      )}

      <Pressable
        testID={testID('info-button')}
        accessibilityRole="button"
        accessibilityLabel={t('study.examples')}
        hitSlop={8}
        onPress={() => setShowExamples((value) => !value)}
        style={({ pressed }) => [styles.infoButton, pressed && styles.infoButtonPressed]}
      >
        {showExamples ? (
          <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
            <Path
              d="M6 6l12 12M18 6L6 18"
              stroke={colors.text}
              strokeWidth={2.2}
              strokeLinecap="round"
            />
          </Svg>
        ) : (
          <Text style={styles.infoText}>i</Text>
        )}
      </Pressable>

      {actions !== undefined && !showExamples ? (
        <View style={styles.actions}>{actions}</View>
      ) : (
        <View style={styles.actionsPlaceholder} />
      )}
    </View>
  );
}

function ExampleStar({ size, color }: { size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Polygon
        points="12,2 15,9 22,9.5 17,14 18.5,21 12,17.5 5.5,21 7,14 2,9.5 9,9"
        fill={color}
      />
    </Svg>
  );
}

function makeStyles(colors: Palette) {
  return StyleSheet.create({
    card: {
      flex: 1,
      marginHorizontal: spacing.sm,
      marginBottom: spacing.sm,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.lg,
      borderRadius: radius.card,
      backgroundColor: colors.card,
    },
    faceCenter: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    revealedBody: {
      flex: 1,
      alignItems: 'center',
    },
    revealedTop: {
      alignItems: 'center',
    },
    revealedBottom: {
      alignItems: 'center',
    },
    spacerLarge: {
      flex: 2,
    },
    spacerSmall: {
      flex: 1,
    },
    englishWord: {
      fontSize: 42,
      fontWeight: '400',
      color: colors.text,
      textAlign: 'center',
    },
    russianWord: {
      fontSize: 42,
      fontWeight: '400',
      color: colors.text,
      textAlign: 'center',
    },
    transcription: {
      marginTop: spacing.xs,
      fontSize: 22,
      fontWeight: '400',
      color: colors.textMuted,
      textAlign: 'center',
    },
    partOfSpeech: {
      marginTop: spacing.xs,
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
    infoButton: {
      position: 'absolute',
      top: spacing.md,
      right: spacing.md,
      width: 32,
      height: 32,
      borderRadius: radius.circle,
      backgroundColor: colors.button,
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 2,
    },
    infoButtonPressed: {
      backgroundColor: colors.buttonPressed,
    },
    infoText: {
      fontSize: 17,
      fontWeight: '700',
      color: colors.text,
    },
    examplesBody: {
      flex: 1,
    },
    examplesHeader: {
      paddingRight: 40,
      marginBottom: spacing.lg,
    },
    examplesTitle: {
      fontSize: 24,
      fontWeight: '700',
      color: colors.text,
    },
    examplesScroll: {
      flex: 1,
    },
    examplesContent: {
      paddingBottom: spacing.md,
      gap: spacing.xl,
    },
    examplesEmpty: {
      fontSize: 16,
      color: colors.textMuted,
    },
    exampleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    examplePressed: {
      opacity: 0.6,
    },
    exampleSpeaker: {
      width: 28,
      alignItems: 'center',
    },
    exampleText: {
      flex: 1,
    },
    exampleEnglish: {
      fontSize: 18,
      color: colors.text,
      lineHeight: 24,
    },
    exampleRussian: {
      marginTop: 4,
      fontSize: 17,
      color: colors.text,
      lineHeight: 23,
    },
    actions: {
      marginTop: 'auto',
    },
    actionsPlaceholder: {
      marginTop: 'auto',
      height: 56,
    },
  });
}
