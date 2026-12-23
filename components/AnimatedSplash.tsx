import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Platform,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Svg, {
  Defs,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';

interface AnimatedSplashProps {
  ready: boolean;
  isDark: boolean;
  isAmoled: boolean;
  onFinish: () => void;
}

const STAGE_SIZE = 240;
const GLOW_SIZE = 360;
const RIPPLE_SIZE = 124;
const LOGO_CORE_SIZE = 112;
const MARK_SIZE = 78;

const BRAND_LETTERS = ['S', 'H', 'I', 'O', 'R', 'I'];

// Exact two-piece Shiori bookmark paths from scripts/generate-icons.mjs
const TOP_FOLD_PATH =
  'M 396 264 L 628 264 Q 688 264 688 324 L 688 368 Q 688 392 665 400 L 359 504 Q 336 512 336 488 L 336 324 Q 336 264 396 264 Z';

const BOTTOM_RIBBON_PATH =
  'M 359 560 L 665 456 Q 688 448 688 472 L 688 732 Q 688 760 664 745 L 536 661 Q 512 646 488 661 L 360 745 Q 336 760 336 732 L 336 592 Q 336 568 359 560 Z';

// Vertical gap in 1024x1024 viewBox is 56 units -> half-gap at MARK_SIZE closes the seam cleanly
const FUSE_SHIFT_Y = (28 * MARK_SIZE) / 1024;

function centeredRect(size: number, container = STAGE_SIZE) {
  const offset = (container - size) / 2;
  return {
    position: 'absolute' as const,
    width: size,
    height: size,
    top: offset,
    left: offset,
  };
}

export function AnimatedSplash({
  ready,
  isDark,
  isAmoled,
  onFinish,
}: AnimatedSplashProps) {
  const { width, height } = useWindowDimensions();
  const useNative = Platform.OS !== 'web';

  const bg = isAmoled ? '#000000' : isDark ? '#0E1117' : '#F8FAFC';
  const cardBg = isAmoled ? '#0B0D12' : isDark ? '#151923' : '#FFFFFF';
  const accent = '#38BDF8';
  const secondary = '#6366F1';
  const textColor = isDark || isAmoled ? '#FFFFFF' : '#0F172A';
  const mutedColor = isDark || isAmoled ? 'rgba(255,255,255,0.52)' : 'rgba(15,23,42,0.5)';

  // Exit animations
  const containerOpacity = useRef(new Animated.Value(1)).current;
  const warpScale = useRef(new Animated.Value(1)).current;

  // Stage & tile entrance
  const glowAnim = useRef(new Animated.Value(0)).current;
  const tileScale = useRef(new Animated.Value(0.86)).current;
  const tileOpacity = useRef(new Animated.Value(0)).current;

  // Top & bottom fusion progress: 0 = separated -> 1 = fused
  const fuseProgress = useRef(new Animated.Value(0)).current;
  const impactScale = useRef(new Animated.Value(1)).current;

  // Fusion shockwave & glass sheen
  const rippleProgress = useRef(new Animated.Value(0)).current;
  const sheenProgress = useRef(new Animated.Value(0)).current;

  // Wordmark
  const letterAnims = useRef(BRAND_LETTERS.map(() => new Animated.Value(0))).current;
  const taglineAnim = useRef(new Animated.Value(0)).current;

  const minTimePassedRef = useRef(false);
  const exitStartedRef = useRef(false);
  const readyRef = useRef(ready);
  readyRef.current = ready;

  const triggerExit = () => {
    if (exitStartedRef.current) return;
    exitStartedRef.current = true;

    Animated.parallel([
      Animated.timing(warpScale, {
        toValue: 1.45,
        duration: 420,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: useNative,
      }),
      Animated.timing(containerOpacity, {
        toValue: 0,
        duration: 380,
        delay: 50,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: useNative,
      }),
    ]).start(() => {
      onFinish();
    });
  };

  useEffect(() => {
    Animated.parallel([
      // 1. Ambient glow + frosted tile fade in
      Animated.timing(glowAnim, {
        toValue: 1,
        duration: 750,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: useNative,
      }),
      Animated.timing(tileOpacity, {
        toValue: 1,
        duration: 320,
        easing: Easing.out(Easing.quad),
        useNativeDriver: useNative,
      }),
      Animated.spring(tileScale, {
        toValue: 1,
        friction: 7,
        tension: 56,
        useNativeDriver: useNative,
      }),

      // 2. Top fold & bottom ribbon magnetically fuse together
      Animated.sequence([
        Animated.delay(220),
        Animated.timing(fuseProgress, {
          toValue: 1,
          duration: 520,
          easing: Easing.bezier(0.42, 0, 0.16, 1),
          useNativeDriver: useNative,
        }),
        // Crisp impact pulse + ripple + glass sheen right on fusion
        Animated.parallel([
          Animated.sequence([
            Animated.timing(impactScale, {
              toValue: 1.07,
              duration: 110,
              easing: Easing.out(Easing.quad),
              useNativeDriver: useNative,
            }),
            Animated.spring(impactScale, {
              toValue: 1,
              friction: 6,
              tension: 90,
              useNativeDriver: useNative,
            }),
          ]),
          Animated.timing(rippleProgress, {
            toValue: 1,
            duration: 680,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: useNative,
          }),
          Animated.timing(sheenProgress, {
            toValue: 1,
            duration: 580,
            easing: Easing.inOut(Easing.cubic),
            useNativeDriver: useNative,
          }),
        ]),
      ]),

      // 3. Staggered kinetic wordmark right after fusion
      Animated.sequence([
        Animated.delay(680),
        Animated.stagger(
          50,
          letterAnims.map((anim) =>
            Animated.spring(anim, {
              toValue: 1,
              friction: 7,
              tension: 66,
              useNativeDriver: useNative,
            })
          )
        ),
      ]),

      // 4. Tagline fade-up
      Animated.sequence([
        Animated.delay(1020),
        Animated.timing(taglineAnim, {
          toValue: 1,
          duration: 380,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: useNative,
        }),
      ]),
    ]).start();

    const timer = setTimeout(() => {
      minTimePassedRef.current = true;
      if (readyRef.current) {
        triggerExit();
      }
    }, 1850);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (ready && minTimePassedRef.current) {
      triggerExit();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.overlay,
        {
          width,
          height,
          backgroundColor: bg,
          opacity: containerOpacity,
        },
      ]}
    >
      <Animated.View
        style={[
          styles.warpWrap,
          { transform: [{ scale: warpScale }] },
        ]}
      >
        <View style={styles.stage}>
          {/* Feathered Dual-Tone Ambient Glow */}
          <Animated.View
            style={[
              centeredRect(GLOW_SIZE),
              {
                opacity: glowAnim,
                transform: [
                  {
                    scale: glowAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.6, 1.05],
                    }),
                  },
                ],
              },
            ]}
          >
            <Svg width={GLOW_SIZE} height={GLOW_SIZE} viewBox="0 0 360 360">
              <Defs>
                <RadialGradient id="shioriGlowTop" cx="44%" cy="42%" r="48%">
                  <Stop offset="0%" stopColor={accent} stopOpacity={isDark || isAmoled ? '0.26' : '0.18'} />
                  <Stop offset="60%" stopColor={accent} stopOpacity="0.06" />
                  <Stop offset="100%" stopColor={accent} stopOpacity="0" />
                </RadialGradient>
                <RadialGradient id="shioriGlowBottom" cx="58%" cy="58%" r="46%">
                  <Stop offset="0%" stopColor={secondary} stopOpacity={isDark || isAmoled ? '0.22' : '0.14'} />
                  <Stop offset="60%" stopColor={secondary} stopOpacity="0.05" />
                  <Stop offset="100%" stopColor={secondary} stopOpacity="0" />
                </RadialGradient>
              </Defs>
              <Rect width="360" height="360" fill="url(#shioriGlowTop)" />
              <Rect width="360" height="360" fill="url(#shioriGlowBottom)" />
            </Svg>
          </Animated.View>

          {/* Expanding Fusion Shockwave Ring */}
          <Animated.View
            style={[
              centeredRect(RIPPLE_SIZE),
              styles.ripple,
              {
                borderRadius: RIPPLE_SIZE / 2,
                borderColor: accent,
                opacity: rippleProgress.interpolate({
                  inputRange: [0, 0.15, 1],
                  outputRange: [0, 0.45, 0],
                }),
                transform: [
                  {
                    scale: rippleProgress.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.85, 1.9],
                    }),
                  },
                ],
              },
            ]}
          />

          {/* Recessed Logo Tile with Two-Piece Fusing Shiori Mark */}
          <Animated.View
            style={[
              centeredRect(LOGO_CORE_SIZE),
              styles.logoCore,
              {
                backgroundColor: cardBg,
                borderColor: isDark || isAmoled ? 'rgba(56, 189, 248, 0.32)' : 'rgba(56, 189, 248, 0.28)',
                opacity: tileOpacity,
                transform: [{ scale: tileScale }],
              },
            ]}
          >
            <Animated.View
              style={[
                styles.markStage,
                { transform: [{ scale: impactScale }] },
              ]}
            >
              {/* Bottom Ribbon — glides up-left into the seam */}
              <Animated.View
                style={[
                  StyleSheet.absoluteFill,
                  {
                    opacity: fuseProgress.interpolate({
                      inputRange: [0, 0.5, 1],
                      outputRange: [0.45, 0.9, 1],
                    }),
                    transform: [
                      {
                        translateX: fuseProgress.interpolate({
                          inputRange: [0, 1],
                          outputRange: [10, 0],
                        }),
                      },
                      {
                        translateY: fuseProgress.interpolate({
                          inputRange: [0, 1],
                          outputRange: [18, -FUSE_SHIFT_Y],
                        }),
                      },
                    ],
                  },
                ]}
              >
                <Svg width={MARK_SIZE} height={MARK_SIZE} viewBox="0 0 1024 1024">
                  <Defs>
                    <LinearGradient id="splashBottomGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <Stop offset="0%" stopColor="#38BDF8" />
                      <Stop offset="100%" stopColor="#6366F1" />
                    </LinearGradient>
                  </Defs>
                  <Path d={BOTTOM_RIBBON_PATH} fill="url(#splashBottomGrad)" />
                </Svg>
              </Animated.View>

              {/* Top Fold — glides down-right to fuse with the bottom ribbon */}
              <Animated.View
                style={[
                  StyleSheet.absoluteFill,
                  {
                    opacity: fuseProgress.interpolate({
                      inputRange: [0, 0.5, 1],
                      outputRange: [0.45, 0.9, 1],
                    }),
                    transform: [
                      {
                        translateX: fuseProgress.interpolate({
                          inputRange: [0, 1],
                          outputRange: [-10, 0],
                        }),
                      },
                      {
                        translateY: fuseProgress.interpolate({
                          inputRange: [0, 1],
                          outputRange: [-18, FUSE_SHIFT_Y],
                        }),
                      },
                    ],
                  },
                ]}
              >
                <Svg width={MARK_SIZE} height={MARK_SIZE} viewBox="0 0 1024 1024">
                  <Defs>
                    <LinearGradient id="splashTopGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <Stop offset="0%" stopColor="#7DD3FC" />
                      <Stop offset="100%" stopColor="#38BDF8" />
                    </LinearGradient>
                  </Defs>
                  <Path d={TOP_FOLD_PATH} fill="url(#splashTopGrad)" />
                </Svg>
              </Animated.View>
            </Animated.View>

            {/* Diagonal Glass Sheen Sweep */}
            <Animated.View
              pointerEvents="none"
              style={[
                styles.sheenBar,
                {
                  opacity: sheenProgress.interpolate({
                    inputRange: [0, 0.25, 0.75, 1],
                    outputRange: [0, 0.42, 0.42, 0],
                  }),
                  transform: [
                    { rotate: '28deg' },
                    {
                      translateX: sheenProgress.interpolate({
                        inputRange: [0, 1],
                        outputRange: [-110, 110],
                      }),
                    },
                  ],
                },
              ]}
            />
          </Animated.View>
        </View>

        {/* Kinetic Letter-by-Letter Wordmark */}
        <View style={styles.wordmarkSection}>
          <View style={styles.letterRow}>
            {BRAND_LETTERS.map((char, idx) => (
              <Animated.View
                key={`${char}-${idx}`}
                style={{
                  opacity: letterAnims[idx],
                  transform: [
                    {
                      translateY: letterAnims[idx].interpolate({
                        inputRange: [0, 1],
                        outputRange: [16, 0],
                      }),
                    },
                    {
                      scale: letterAnims[idx].interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.84, 1],
                      }),
                    },
                  ],
                }}
              >
                <Text style={[styles.brandLetter, { color: textColor }]}>{char}</Text>
              </Animated.View>
            ))}
          </View>

          <Animated.View
            style={{
              opacity: taglineAnim,
              transform: [
                {
                  translateY: taglineAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [8, 0],
                  }),
                },
              ],
            }}
          >
            <Text style={[styles.tagline, { color: mutedColor }]}>
              CURATED WALLPAPERS
            </Text>
          </Animated.View>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    zIndex: 999,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  warpWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
  },
  stage: {
    width: STAGE_SIZE,
    height: STAGE_SIZE,
    overflow: 'visible',
  },
  ripple: {
    borderWidth: 1.5,
  },
  logoCore: {
    borderRadius: 32,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.4,
    shadowRadius: 24,
    elevation: 14,
  },
  markStage: {
    width: MARK_SIZE,
    height: MARK_SIZE,
  },
  sheenBar: {
    position: 'absolute',
    top: -34,
    left: (LOGO_CORE_SIZE - 34) / 2,
    width: 34,
    height: 180,
    backgroundColor: 'rgba(255, 255, 255, 0.42)',
  },
  wordmarkSection: {
    alignItems: 'center',
    gap: 8,
  },
  letterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandLetter: {
    fontFamily: 'Montserrat_800ExtraBold',
    fontSize: 24,
  },
  tagline: {
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: 10,
    letterSpacing: 3.2,
  },
});