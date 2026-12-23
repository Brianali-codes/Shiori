import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Image,
  TouchableOpacity,
  Dimensions,
  Animated,
  Modal,
  Easing,
  Platform,
} from 'react-native';
import { Shuffle, CloseCircle, TickCircle } from 'iconsax-react-nativejs';
import { Text, useTheme as usePaperTheme } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useTranslation } from 'react-i18next';
import { wallhavenAPI, WallpaperPreview } from '@/app/services/wallhaven';
import { FontSizes } from '@/constants/FontSizes';

const { width } = Dimensions.get('window');
const DECK_CARD_WIDTH = Math.min(width * 0.72, 310);
const DECK_CARD_HEIGHT = DECK_CARD_WIDTH * 1.48;
const SEED_CHARS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

type ShufflePhase = 'idle' | 'shuffling' | 'revealed' | 'error';

interface ShuffleModalProps {
  visible: boolean;
  onClose: () => void;
}

// Module-level pool so subsequent shuffles start flipping immediately with 0ms wait
let cachedShufflePool: WallpaperPreview[] = [];
let lastWinnerId: string | null = null;

const generateSeed = (length = 6) => {
  let result = '';
  for (let i = 0; i < length; i++) {
    result += SEED_CHARS[Math.floor(Math.random() * SEED_CHARS.length)];
  }
  return result;
};

const deduplicateWallpapers = (items: WallpaperPreview[]): WallpaperPreview[] => {
  const seen = new Set<string>();
  const unique: WallpaperPreview[] = [];
  for (const item of items) {
    if (item?.id && !seen.has(item.id)) {
      seen.add(item.id);
      unique.push(item);
    }
  }
  return unique;
};

const pickRandomWallpaper = (
  items: WallpaperPreview[],
  excludeId?: string | null
): WallpaperPreview | null => {
  if (items.length === 0) return null;
  const filtered =
    excludeId && items.length > 1 ? items.filter((item) => item.id !== excludeId) : items;
  const pool = filtered.length > 0 ? filtered : items;
  return pool[Math.floor(Math.random() * pool.length)];
};

export const ShuffleModal: React.FC<ShuffleModalProps> = ({ visible, onClose }) => {
  const { t } = useTranslation();
  const paperTheme = usePaperTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [phase, setPhase] = useState<ShufflePhase>('idle');
  const [activeCard, setActiveCard] = useState<WallpaperPreview | null>(null);
  const [backLeft, setBackLeft] = useState<WallpaperPreview | null>(null);
  const [backRight, setBackRight] = useState<WallpaperPreview | null>(null);
  const [winner, setWinner] = useState<WallpaperPreview | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  const cardScale = useRef(new Animated.Value(1)).current;
  const cardTilt = useRef(new Animated.Value(0)).current;
  const cardTranslateX = useRef(new Animated.Value(0)).current;
  const backDeckSpread = useRef(new Animated.Value(1)).current;
  const revealBadgeOpacity = useRef(new Animated.Value(0)).current;

  const sessionRef = useRef(0);
  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const isMountedRef = useRef(true);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => clearTimeout(id));
    timersRef.current.clear();
  }, []);

  const trackDelay = useCallback((ms: number) => {
    return new Promise<void>((resolve) => {
      const id = setTimeout(() => {
        timersRef.current.delete(id);
        resolve();
      }, ms);
      timersRef.current.add(id);
    });
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      sessionRef.current += 1;
      clearTimers();
    };
  }, [clearTimers]);

  const handleCancel = useCallback(() => {
    sessionRef.current += 1;
    clearTimers();
    setPhase('idle');
    setWinner(null);
    setErrorText(null);
    onClose();
  }, [clearTimers, onClose]);

  const openWinnerImmediately = useCallback(() => {
    if (!winner) return;
    const id = winner.id;
    handleCancel();
    router.push(`/wallpaper/${id}`);
  }, [winner, handleCancel, router]);

  const animateShuffleBeat = useCallback(
    (direction: 1 | -1, stepMs: number) => {
      cardScale.setValue(0.92);
      cardTilt.setValue(direction * 0.7);
      cardTranslateX.setValue(direction * 20);

      Animated.parallel([
        Animated.timing(cardScale, {
          toValue: 1,
          duration: Math.max(stepMs, 95),
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(cardTilt, {
          toValue: 0,
          duration: Math.max(stepMs, 95),
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(cardTranslateX, {
          toValue: 0,
          duration: Math.max(stepMs, 95),
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
    },
    [cardScale, cardTilt, cardTranslateX]
  );

  useEffect(() => {
    if (!visible) return;

    const runShuffle = async () => {
      const sessionId = ++sessionRef.current;
      clearTimers();

      if (Platform.OS !== 'web') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      }

      cardScale.setValue(0.94);
      cardTilt.setValue(0);
      cardTranslateX.setValue(0);
      backDeckSpread.setValue(1);
      revealBadgeOpacity.setValue(0);

      setErrorText(null);
      setWinner(null);
      setPhase('shuffling');

      const warmPool = cachedShufflePool;
      if (warmPool.length > 0) {
        setActiveCard(pickRandomWallpaper(warmPool, lastWinnerId));
        setBackLeft(pickRandomWallpaper(warmPool));
        setBackRight(pickRandomWallpaper(warmPool));
      } else {
        setActiveCard(null);
        setBackLeft(null);
        setBackRight(null);
      }

      const isAlive = () => isMountedRef.current && sessionRef.current === sessionId;

      let freshPool: WallpaperPreview[] = [];
      const fetchPromise = (async () => {
        try {
          const res = await wallhavenAPI.search({
            categories: '111',
            sorting: 'random',
            seed: generateSeed(),
            purity: '100',
            page: 1,
          });
          if (res?.data?.length) {
            freshPool = deduplicateWallpapers(res.data);
            cachedShufflePool = freshPool;
          }
        } catch (err) {
          console.warn('Shuffle API fetch failed:', err);
        }
      })();

      if (warmPool.length > 0) {
        let prevId: string | null = null;
        const warmupDelays = [95, 95, 105, 115];
        for (let i = 0; i < warmupDelays.length; i++) {
          if (!isAlive()) return;
          const next = pickRandomWallpaper(warmPool, prevId);
          prevId = next?.id ?? null;
          if (next) {
            setActiveCard(next);
            setBackLeft(pickRandomWallpaper(warmPool, next.id));
            setBackRight(pickRandomWallpaper(warmPool, next.id));
            animateShuffleBeat(i % 2 === 0 ? 1 : -1, warmupDelays[i]);
          }
          await trackDelay(warmupDelays[i]);
        }
      }

      await Promise.race([fetchPromise, trackDelay(4500)]);
      if (!isAlive()) return;

      const winnerPool = freshPool.length > 0 ? freshPool : warmPool;
      const displayPool = deduplicateWallpapers([...freshPool, ...warmPool]);

      if (winnerPool.length === 0) {
        setPhase('error');
        setErrorText(
          t('home.shuffle.emptyError', {
            defaultValue:
              'Could not load a random wallpaper right now. Check your connection and try again.',
          })
        );
        return;
      }

      const chosen = pickRandomWallpaper(winnerPool, lastWinnerId) || winnerPool[0];
      lastWinnerId = chosen.id;

      const chosenUri = chosen.thumbs?.large || chosen.path;
      if (chosenUri) {
        Image.prefetch(chosenUri).catch(() => {});
      }

      const decelDelays = [105, 125, 150, 190, 240, 310, 400];
      let lastShownId: string | null = null;

      for (let i = 0; i < decelDelays.length; i++) {
        if (!isAlive()) return;
        const next = pickRandomWallpaper(displayPool, lastShownId) || chosen;
        lastShownId = next.id;
        setActiveCard(next);
        setBackLeft(pickRandomWallpaper(displayPool, next.id));
        setBackRight(pickRandomWallpaper(displayPool, next.id));
        animateShuffleBeat(i % 2 === 0 ? -1 : 1, decelDelays[i]);

        if (Platform.OS !== 'web' && i >= decelDelays.length - 3) {
          Haptics.selectionAsync().catch(() => {});
        }

        await trackDelay(decelDelays[i]);
      }

      if (!isAlive()) return;

      setActiveCard(chosen);
      setWinner(chosen);
      setPhase('revealed');

      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }

      cardScale.setValue(0.9);
      cardTilt.setValue(0);
      cardTranslateX.setValue(0);

      Animated.parallel([
        Animated.spring(cardScale, {
          toValue: 1,
          friction: 5,
          tension: 110,
          useNativeDriver: true,
        }),
        Animated.timing(backDeckSpread, {
          toValue: 0,
          duration: 320,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(revealBadgeOpacity, {
          toValue: 1,
          duration: 280,
          useNativeDriver: true,
        }),
      ]).start();

      await trackDelay(950);
      if (!isAlive()) return;

      setPhase('idle');
      setWinner(null);
      onClose();
      router.push(`/wallpaper/${chosen.id}`);
    };

    runShuffle();
  }, [
    visible,
    clearTimers,
    cardScale,
    cardTilt,
    cardTranslateX,
    backDeckSpread,
    revealBadgeOpacity,
    animateShuffleBeat,
    trackDelay,
    t,
    onClose,
    router,
  ]);

  const cardRotateInterpolate = cardTilt.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: ['-5deg', '0deg', '5deg'],
  });
  const backLeftRotate = backDeckSpread.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '-8deg'],
  });
  const backLeftTranslateX = backDeckSpread.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -24],
  });
  const backRightRotate = backDeckSpread.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '8deg'],
  });
  const backRightTranslateX = backDeckSpread.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 24],
  });
  const backDeckOpacity = backDeckSpread.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 0.55],
  });

  const ambientColor = activeCard?.colors?.[0] || paperTheme.colors.primary;

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      statusBarTranslucent
      onRequestClose={handleCancel}
    >
      <View style={styles.overlayRoot}>
        <BlurView intensity={45} tint="dark" style={StyleSheet.absoluteFill} />
        <View style={styles.backdropTint} />

        <TouchableOpacity
          style={[styles.closeBtn, { top: Math.max(insets.top + 12, 40) }]}
          onPress={handleCancel}
          activeOpacity={0.8}
        >
          <CloseCircle size={24} color="#FFFFFF" variant="Outline" />
        </TouchableOpacity>

        <View pointerEvents="none" style={[styles.ambientGlow, { backgroundColor: ambientColor }]} />

        <View style={styles.centerContent}>
          <Text style={styles.overline}>
            {phase === 'revealed'
              ? t('home.shuffle.foundLabel', { defaultValue: 'MATCH FOUND' })
              : phase === 'error'
              ? t('home.shuffle.errorLabel', { defaultValue: 'UNAVAILABLE' })
              : t('home.shuffle.shufflingLabel', { defaultValue: 'SHUFFLING' })}
          </Text>
          <Text style={styles.title}>
            {phase === 'revealed'
              ? t('home.shuffle.opening', { defaultValue: 'Opening wallpaper...' })
              : phase === 'error'
              ? t('common.error', { defaultValue: 'Error' })
              : t('home.shuffle.discovering', { defaultValue: 'Finding a backdrop' })}
          </Text>

          {phase === 'error' ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{errorText}</Text>
              <TouchableOpacity
                style={[styles.dismissBtn, { backgroundColor: paperTheme.colors.primary }]}
                onPress={handleCancel}
                activeOpacity={0.85}
              >
                <Text style={[styles.dismissText, { color: paperTheme.colors.onPrimary }]}>
                  {t('common.close', { defaultValue: 'Close' })}
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.deckStage}>
              {backLeft && (
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.deckBackCard,
                    {
                      opacity: backDeckOpacity,
                      transform: [
                        { translateX: backLeftTranslateX },
                        { rotate: backLeftRotate },
                        { scale: 0.88 },
                      ],
                    },
                  ]}
                >
                  <Image
                    source={{ uri: backLeft.thumbs?.large || backLeft.path }}
                    style={styles.cardImage}
                  />
                </Animated.View>
              )}

              {backRight && (
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.deckBackCard,
                    {
                      opacity: backDeckOpacity,
                      transform: [
                        { translateX: backRightTranslateX },
                        { rotate: backRightRotate },
                        { scale: 0.88 },
                      ],
                    },
                  ]}
                >
                  <Image
                    source={{ uri: backRight.thumbs?.large || backRight.path }}
                    style={styles.cardImage}
                  />
                </Animated.View>
              )}

              <Animated.View
                style={[
                  styles.deckFrontCard,
                  {
                    borderColor:
                      phase === 'revealed'
                        ? paperTheme.colors.primary
                        : 'rgba(255, 255, 255, 0.24)',
                    transform: [
                      { translateX: cardTranslateX },
                      { rotate: cardRotateInterpolate },
                      { scale: cardScale },
                    ],
                  },
                ]}
              >
                <TouchableOpacity
                  style={{ flex: 1 }}
                  activeOpacity={0.95}
                  disabled={phase !== 'revealed'}
                  onPress={openWinnerImmediately}
                >
                  {activeCard ? (
                    <>
                      <Image
                        source={{ uri: activeCard.thumbs?.large || activeCard.path }}
                        style={styles.cardImage}
                      />
                      <LinearGradient
                        colors={['transparent', 'rgba(0,0,0,0.85)']}
                        style={styles.deckCardGradient}
                      >
                        <View style={styles.cardFooterRow}>
                          <View style={styles.deckMetaGroup}>
                            <View style={styles.badgeContainer}>
                              <Text style={styles.badgeText}>{activeCard.resolution}</Text>
                            </View>
                            <Text style={styles.deckCategoryText}>
                              {(activeCard.category || 'general').toUpperCase()}
                            </Text>
                          </View>

                          {activeCard.colors && activeCard.colors.length > 0 && (
                            <View style={styles.paletteRow}>
                              {activeCard.colors.slice(0, 3).map((hex, idx) => (
                                <View
                                  key={`shuffle-c-${idx}`}
                                  style={[styles.paletteDot, { backgroundColor: hex }]}
                                />
                              ))}
                            </View>
                          )}
                        </View>
                      </LinearGradient>
                    </>
                  ) : (
                    <View style={styles.deckPlaceholder}>
                      <Shuffle size={34} color="rgba(255,255,255,0.65)" variant="Outline" />
                    </View>
                  )}
                </TouchableOpacity>
              </Animated.View>
            </View>
          )}

          {phase === 'revealed' && (
            <Animated.View style={[styles.revealPill, { opacity: revealBadgeOpacity }]}>
              <TickCircle size={15} color={paperTheme.colors.primary} variant="Bold" />
              <Text style={styles.revealPillText}>
                {t('home.shuffle.tapToOpen', { defaultValue: 'Ready to download' })}
              </Text>
            </Animated.View>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlayRoot: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  backdropTint: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(6, 8, 14, 0.72)' },
  closeBtn: {
    position: 'absolute',
    right: 20,
    zIndex: 10,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ambientGlow: {
    position: 'absolute',
    width: DECK_CARD_WIDTH * 1.15,
    height: DECK_CARD_WIDTH * 1.15,
    borderRadius: DECK_CARD_WIDTH * 0.575,
    opacity: 0.24,
  },
  centerContent: { alignItems: 'center', paddingHorizontal: 20 },
  overline: {
    fontFamily: 'Montserrat_700Bold',
    fontSize: 10,
    letterSpacing: 2.2,
    color: 'rgba(255, 255, 255, 0.7)',
    marginBottom: 4,
  },
  title: {
    fontFamily: 'Montserrat_800ExtraBold',
    fontSize: FontSizes.h3,
    color: '#FFFFFF',
    marginBottom: 24,
    textAlign: 'center',
  },
  deckStage: {
    width: DECK_CARD_WIDTH,
    height: DECK_CARD_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deckBackCard: {
    position: 'absolute',
    width: DECK_CARD_WIDTH,
    height: DECK_CARD_HEIGHT,
    borderRadius: 26,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    backgroundColor: '#161820',
  },
  deckFrontCard: {
    width: DECK_CARD_WIDTH,
    height: DECK_CARD_HEIGHT,
    borderRadius: 26,
    overflow: 'hidden',
    borderWidth: 2,
    backgroundColor: '#161820',
    elevation: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.45,
    shadowRadius: 24,
  },
  cardImage: { width: '100%', height: '100%' },
  deckCardGradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 92,
    justifyContent: 'flex-end',
    padding: 14,
  },
  cardFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  deckMetaGroup: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  badgeContainer: {
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  badgeText: { color: '#FFFFFF', fontSize: 9, fontFamily: 'Montserrat_600SemiBold' },
  deckCategoryText: {
    color: 'rgba(255, 255, 255, 0.78)',
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: 10,
    letterSpacing: 1,
  },
  paletteRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  paletteDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.45)',
  },
  deckPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  revealPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 22,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  revealPillText: { color: '#FFFFFF', fontFamily: 'Montserrat_600SemiBold', fontSize: 12 },
  errorBox: {
    width: DECK_CARD_WIDTH,
    padding: 22,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    gap: 16,
  },
  errorText: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontFamily: 'Montserrat_500Medium',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 20,
  },
  dismissBtn: { paddingHorizontal: 24, paddingVertical: 11, borderRadius: 20 },
  dismissText: { fontFamily: 'Montserrat_700Bold', fontSize: 13 },
});