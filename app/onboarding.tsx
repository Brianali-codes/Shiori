import {
  StyleSheet,
  View,
  Dimensions,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  Modal,
} from 'react-native';
import { Text, useTheme } from 'react-native-paper';
import Animated, {
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  withSpring,
  withSequence,
  interpolate,
  Extrapolate,
} from 'react-native-reanimated';
import { memo, useState, useEffect, useCallback, useMemo } from 'react';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import LottieView from 'lottie-react-native';
import {
  ArrowRight2,
  ArrowLeft2,
  DocumentText1,
  TickCircle,
  Heart,
  Star,
  Setting2,
} from 'iconsax-react-nativejs';
import { useTranslation } from 'react-i18next';

const CURRENT_APP_VERSION = '1.0.1';
const ONBOARDING_VERSION_KEY = 'onboardingCompletedForVersion';

type AnimationName = 'welcome' | 'search' | 'document' | 'confetti';

type OnboardingStep = {
  title: string;
  subtitle: string;
  description: string;
  lottie: AnimationName;
  gradientColors: readonly [string, string];
  showAgreement?: boolean;
};

const { width, height } = Dimensions.get('window');

const LottieAnimation = memo(({ animationName }: { animationName: AnimationName }) => {
  const animations = {
    welcome: require('../assets/animations/welcome.json'),
    search: require('../assets/animations/search.json'),
    document: require('../assets/animations/document.json'),
    confetti: require('../assets/animations/confetti.json'),
  };

  return <LottieView source={animations[animationName]} autoPlay loop style={styles.lottie} />;
});

const StepIndicator = memo(({ active, theme }: { active: boolean; theme: any }) => {
  const indicatorWidth = useSharedValue(active ? 28 : 8);
  const opacity = useSharedValue(active ? 1 : 0.35);
  const scale = useSharedValue(active ? 1 : 0.85);

  useEffect(() => {
    if (active) {
      scale.value = withSequence(
        withTiming(1.15, { duration: 150 }),
        withTiming(1, { duration: 150 })
      );
      indicatorWidth.value = withSpring(28, { mass: 0.6, damping: 10, stiffness: 120 });
      opacity.value = withTiming(1, { duration: 200 });
    } else {
      scale.value = withTiming(0.85, { duration: 200 });
      indicatorWidth.value = withSpring(8, { mass: 0.6, damping: 10, stiffness: 120 });
      opacity.value = withTiming(0.35, { duration: 200 });
    }
  }, [active, indicatorWidth, opacity, scale]);

  return (
    <View style={styles.indicatorContainer}>
      <Animated.View
        style={[
          styles.indicator,
          {
            width: indicatorWidth,
            opacity,
            transform: [{ scale }],
            backgroundColor: active
              ? theme.colors.primary
              : theme.dark
              ? 'rgba(255, 255, 255, 0.25)'
              : 'rgba(0, 0, 0, 0.15)',
          },
        ]}
      />
    </View>
  );
});

const OnboardingScreen = () => {
  const { t } = useTranslation();
  const [loadingCheck, setLoadingCheck] = useState(true);
  const [currentStep, setCurrentStep] = useState(0);
  const [agreementVisible, setAgreementVisible] = useState(false);
  const [agreementAccepted, setAgreementAccepted] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const [hapticFeedback, setHapticFeedback] = useState(true);
  const [soundEffects, setSoundEffects] = useState(true);
  const [settingsVisible, setSettingsVisible] = useState(false);

  const contentOpacity = useSharedValue(1);
  const contentScale = useSharedValue(1);
  const contentTranslateX = useSharedValue(0);
  const backgroundProgress = useSharedValue(1);

  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const surfaceBg = theme.dark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.035)';
  const subtleBorder = theme.dark ? 'rgba(255, 255, 255, 0.09)' : 'rgba(0, 0, 0, 0.07)';
  const textMuted = theme.dark ? 'rgba(255, 255, 255, 0.6)' : 'rgba(0, 0, 0, 0.55)';

  useEffect(() => {
    let isMounted = true;
    const checkOnboardingStatus = async () => {
      try {
        const completedVersion = await AsyncStorage.getItem(ONBOARDING_VERSION_KEY);
        if (completedVersion === CURRENT_APP_VERSION) {
          router.replace('/(tabs)');
          return;
        }
      } catch (error) {
        console.error('Error reading onboarding status:', error);
      } finally {
        if (isMounted) setLoadingCheck(false);
      }
    };

    checkOnboardingStatus();
    return () => {
      isMounted = false;
    };
  }, []);

  const onboardingSteps: OnboardingStep[] = useMemo(
    () => [
      {
        title: t('onboarding.step1Title'),
        subtitle: t('onboarding.step1Subtitle'),
        description: t('onboarding.step1Desc'),
        lottie: 'welcome',
        gradientColors: theme.dark
          ? (['#0D0E12', '#171926'] as const)
          : (['#FFFFFF', '#F2F5FA'] as const),
      },
      {
        title: t('onboarding.step2Title'),
        subtitle: t('onboarding.step2Subtitle'),
        description: t('onboarding.step2Desc'),
        lottie: 'search',
        gradientColors: theme.dark
          ? (['#0D0E12', '#102133'] as const)
          : (['#FFFFFF', '#EDF4FE'] as const),
      },
      {
        title: t('onboarding.step3Title'),
        subtitle: t('onboarding.step3Subtitle'),
        description: t('onboarding.step3Desc'),
        lottie: 'document',
        gradientColors: theme.dark
          ? (['#0D0E12', '#1B182E'] as const)
          : (['#FFFFFF', '#F4F1FF'] as const),
        showAgreement: true,
      },
      {
        title: t('onboarding.step4Title'),
        subtitle: t('onboarding.step4Subtitle'),
        description: t('onboarding.step4Desc'),
        lottie: 'confetti',
        gradientColors: theme.dark
          ? (['#0D0E12', '#092420'] as const)
          : (['#FFFFFF', '#EAF9F4'] as const),
      },
    ],
    [t, theme.dark]
  );

  const handleSkip = useCallback(async () => {
    try {
      await AsyncStorage.setItem(ONBOARDING_VERSION_KEY, CURRENT_APP_VERSION);
    } catch (error) {
      console.error('Error setting AsyncStorage in handleSkip:', error);
    }
    router.replace('/(tabs)');
  }, []);

  const transitionToNextStep = useCallback(
    (nextStep: number) => {
      setCurrentStep(nextStep);
      setIsAnimating(false);

      backgroundProgress.value = withSequence(
        withTiming(0.5, { duration: 150 }),
        withTiming(1, { duration: 350 })
      );
      contentOpacity.value = withTiming(1, { duration: 300 });
      contentScale.value = withTiming(1, { duration: 300 });
      contentTranslateX.value = withTiming(0, { duration: 300 });
    },
    [backgroundProgress, contentOpacity, contentScale, contentTranslateX]
  );

  const handleNext = useCallback(async () => {
    if (isAnimating) return;

    if (currentStep === 2 && !agreementAccepted) {
      setAgreementVisible(true);
      return;
    }

    if (currentStep < onboardingSteps.length - 1) {
      setIsAnimating(true);
      contentOpacity.value = withTiming(0, { duration: 220 });
      contentScale.value = withTiming(0.95, { duration: 220 });
      contentTranslateX.value = withTiming(-width * 0.14, { duration: 220 });

      setTimeout(() => transitionToNextStep(currentStep + 1), 220);
    } else {
      try {
        await AsyncStorage.setItem(ONBOARDING_VERSION_KEY, CURRENT_APP_VERSION);
      } catch (error) {
        console.error('Error setting AsyncStorage in handleNext:', error);
      }
      router.replace('/(tabs)');
    }
  }, [
    currentStep,
    agreementAccepted,
    isAnimating,
    onboardingSteps.length,
    contentOpacity,
    contentScale,
    contentTranslateX,
    transitionToNextStep,
  ]);

  const handleBack = useCallback(() => {
    if (isAnimating || currentStep === 0) return;

    setIsAnimating(true);
    contentOpacity.value = withTiming(0, { duration: 220 });
    contentScale.value = withTiming(0.95, { duration: 220 });
    contentTranslateX.value = withTiming(width * 0.14, { duration: 220 });

    setTimeout(() => transitionToNextStep(currentStep - 1), 220);
  }, [currentStep, isAnimating, contentOpacity, contentScale, contentTranslateX, transitionToNextStep]);

  const animatedContentStyle = useAnimatedStyle(() => ({
    opacity: contentOpacity.value,
    transform: [{ scale: contentScale.value }, { translateX: contentTranslateX.value }],
  }));

  const animatedBackgroundStyle = useAnimatedStyle(() => ({
    opacity: interpolate(backgroundProgress.value, [0, 0.5, 1], [1, 0.85, 1], Extrapolate.CLAMP),
  }));

  const canGoBack = currentStep > 0;
  const isLastStep = currentStep === onboardingSteps.length - 1;

  if (loadingCheck) {
    return (
      <View
        style={[
          styles.container,
          { justifyContent: 'center', alignItems: 'center', backgroundColor: theme.colors.background },
        ]}
      >
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar style={theme.dark ? 'light' : 'dark'} />

      <Animated.View style={[styles.backgroundContainer, animatedBackgroundStyle]}>
        <LinearGradient
          colors={onboardingSteps[currentStep].gradientColors}
          style={styles.background}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        />
      </Animated.View>

      <View
        style={[
          styles.content,
          { paddingTop: Math.max(insets.top + 12, 24), paddingBottom: Math.max(insets.bottom + 16, 24) },
        ]}
      >
        {/* Top Bar */}
        <View style={styles.headerNav}>
          <View style={styles.headerLeft}>
            {canGoBack ? (
              <TouchableOpacity
                style={[styles.navIconBtn, { backgroundColor: surfaceBg, borderColor: subtleBorder }]}
                onPress={handleBack}
                activeOpacity={0.75}
              >
                <ArrowLeft2 size={18} color={theme.colors.onSurface} variant="Outline" />
              </TouchableOpacity>
            ) : (
              <Text style={[styles.brandMark, { color: theme.colors.onSurface }]}>SHIORI</Text>
            )}
          </View>

          <View style={styles.headerRight}>
            <TouchableOpacity
              style={[styles.navIconBtn, { backgroundColor: surfaceBg, borderColor: subtleBorder }]}
              onPress={() => setSettingsVisible(true)}
              activeOpacity={0.75}
            >
              <Setting2 size={18} color={theme.colors.onSurface} variant="Outline" />
            </TouchableOpacity>

            {!isLastStep && (
              <TouchableOpacity
                style={[styles.skipBtn, { backgroundColor: surfaceBg, borderColor: subtleBorder }]}
                onPress={handleSkip}
                activeOpacity={0.75}
              >
                <Text style={[styles.skipText, { color: theme.colors.primary }]}>
                  {t('common.skip')}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Main Step Content */}
        <View style={styles.mainContentWrapper}>
          <Animated.View style={[styles.mainContent, animatedContentStyle]} entering={FadeIn.duration(400)}>
            <View style={styles.animationContainer}>
              <LottieAnimation animationName={onboardingSteps[currentStep].lottie} />
            </View>

            <View
              style={[
                styles.textCard,
                {
                  backgroundColor: theme.dark ? 'rgba(20, 21, 28, 0.78)' : 'rgba(255, 255, 255, 0.88)',
                  borderColor: subtleBorder,
                },
              ]}
            >
              <Text style={[styles.subtitle, { color: theme.colors.primary }]}>
                {onboardingSteps[currentStep].subtitle}
              </Text>

              <Text style={[styles.title, { color: theme.colors.onSurface }]}>
                {onboardingSteps[currentStep].title}
              </Text>

              <Text style={[styles.description, { color: textMuted }]}>
                {onboardingSteps[currentStep].description}
              </Text>

              {onboardingSteps[currentStep].showAgreement && !agreementAccepted && (
                <TouchableOpacity
                  style={[styles.termsBtn, { borderColor: theme.colors.primary, backgroundColor: surfaceBg }]}
                  onPress={() => setAgreementVisible(true)}
                  activeOpacity={0.8}
                >
                  <DocumentText1 size={16} color={theme.colors.primary} variant="Outline" />
                  <Text style={[styles.termsBtnText, { color: theme.colors.primary }]}>
                    {t('onboarding.reviewTerms')}
                  </Text>
                </TouchableOpacity>
              )}

              {onboardingSteps[currentStep].showAgreement && agreementAccepted && (
                <View style={styles.acceptedContainer}>
                  <TickCircle size={18} color="#10B981" variant="Bold" />
                  <Text style={styles.acceptedText}>{t('onboarding.termsAccepted')}</Text>
                </View>
              )}
            </View>
          </Animated.View>
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <View style={styles.indicators}>
            {onboardingSteps.map((_, index) => (
              <StepIndicator key={index} active={currentStep === index} theme={theme} />
            ))}
          </View>

          <Animated.View entering={FadeInDown.delay(100).duration(300)}>
            <TouchableOpacity
              style={[styles.primaryBtn, { backgroundColor: theme.colors.primary }]}
              onPress={handleNext}
              activeOpacity={0.85}
            >
              <Text style={[styles.primaryBtnText, { color: theme.colors.onPrimary }]}>
                {isLastStep ? t('onboarding.getStarted') : t('common.continue')}
              </Text>
              {isLastStep ? (
                <Star size={18} color={theme.colors.onPrimary} variant="Bold" />
              ) : (
                <ArrowRight2 size={18} color={theme.colors.onPrimary} variant="Outline" />
              )}
            </TouchableOpacity>
          </Animated.View>

          <Text style={[styles.progressText, { color: textMuted }]}>
            {t('onboarding.stepProgress', { current: currentStep + 1, total: onboardingSteps.length })}
          </Text>
        </View>
      </View>

      {/* Terms Bottom Sheet */}
      <Modal
        visible={agreementVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setAgreementVisible(false)}
      >
        <TouchableOpacity
          style={styles.sheetOverlay}
          activeOpacity={1}
          onPress={() => setAgreementVisible(false)}
        >
          <View
            style={[
              styles.sheetContent,
              {
                backgroundColor: theme.colors.elevation.level3,
                borderColor: subtleBorder,
                paddingBottom: Math.max(insets.bottom + 16, 26),
              },
            ]}
            onStartShouldSetResponder={() => true}
          >
            <View style={[styles.sheetHandle, { backgroundColor: subtleBorder }]} />
            <Text style={[styles.sheetTitle, { color: theme.colors.onSurface }]}>
              {t('onboarding.termsTitle')}
            </Text>

            <ScrollView style={styles.agreementScroll} showsVerticalScrollIndicator={false}>
              <Text style={[styles.termsBody, { color: theme.colors.onSurface }]}>
                1. Acceptance of Terms{'\n\n'}
                By using Shiori, you agree to these terms and conditions.{'\n\n'}
                2. Wallpaper Content{'\n\n'}
                All wallpapers are sourced from Wallhaven and are subject to their respective licenses.{'\n\n'}
                3. Privacy & Data{'\n\n'}
                We collect no tracking data. Your Wallhaven API key, if provided, is stored locally on your device.
              </Text>
            </ScrollView>

            <View style={styles.sheetActionRow}>
              <TouchableOpacity
                style={[styles.sheetSecondaryBtn, { backgroundColor: surfaceBg, borderColor: subtleBorder }]}
                onPress={() => setAgreementVisible(false)}
                activeOpacity={0.8}
              >
                <Text style={[styles.sheetSecondaryText, { color: theme.colors.error }]}>
                  {t('onboarding.decline')}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.sheetPrimaryBtn, { backgroundColor: theme.colors.primary }]}
                onPress={() => {
                  setAgreementAccepted(true);
                  setAgreementVisible(false);
                }}
                activeOpacity={0.85}
              >
                <Text style={[styles.sheetPrimaryText, { color: theme.colors.onPrimary }]}>
                  {t('onboarding.accept')}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Preferences Bottom Sheet */}
      <Modal
        visible={settingsVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setSettingsVisible(false)}
      >
        <TouchableOpacity
          style={styles.sheetOverlay}
          activeOpacity={1}
          onPress={() => setSettingsVisible(false)}
        >
          <View
            style={[
              styles.sheetContent,
              {
                backgroundColor: theme.colors.elevation.level3,
                borderColor: subtleBorder,
                paddingBottom: Math.max(insets.bottom + 16, 26),
              },
            ]}
            onStartShouldSetResponder={() => true}
          >
            <View style={[styles.sheetHandle, { backgroundColor: subtleBorder }]} />
            <Text style={[styles.sheetTitle, { color: theme.colors.onSurface }]}>
              {t('onboarding.preferences')}
            </Text>

            <View style={[styles.prefRow, { borderBottomColor: subtleBorder }]}>
              <Text style={[styles.prefLabel, { color: theme.colors.onSurface }]}>
                {t('onboarding.hapticFeedback')}
              </Text>
              <TouchableOpacity
                style={[
                  styles.togglePill,
                  {
                    backgroundColor: hapticFeedback ? theme.colors.primary : surfaceBg,
                    borderColor: hapticFeedback ? theme.colors.primary : subtleBorder,
                  },
                ]}
                onPress={() => setHapticFeedback(!hapticFeedback)}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.togglePillText,
                    { color: hapticFeedback ? theme.colors.onPrimary : textMuted },
                  ]}
                >
                  {hapticFeedback ? t('common.on') : t('common.off')}
                </Text>
              </TouchableOpacity>
            </View>

            <View style={[styles.prefRow, { borderBottomColor: subtleBorder }]}>
              <Text style={[styles.prefLabel, { color: theme.colors.onSurface }]}>
                {t('onboarding.soundEffects')}
              </Text>
              <TouchableOpacity
                style={[
                  styles.togglePill,
                  {
                    backgroundColor: soundEffects ? theme.colors.primary : surfaceBg,
                    borderColor: soundEffects ? theme.colors.primary : subtleBorder,
                  },
                ]}
                onPress={() => setSoundEffects(!soundEffects)}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.togglePillText,
                    { color: soundEffects ? theme.colors.onPrimary : textMuted },
                  ]}
                >
                  {soundEffects ? t('common.on') : t('common.off')}
                </Text>
              </TouchableOpacity>
            </View>

            <View style={[styles.settingsInfo, { backgroundColor: surfaceBg, borderColor: subtleBorder }]}>
              <Heart size={16} color={theme.colors.primary} variant="Bold" />
              <Text style={[styles.settingsInfoText, { color: textMuted }]}>
                {t('onboarding.settingsInfo')}
              </Text>
            </View>

            <TouchableOpacity
              style={[styles.primaryBtn, { backgroundColor: theme.colors.primary, marginTop: 16 }]}
              onPress={() => setSettingsVisible(false)}
              activeOpacity={0.85}
            >
              <Text style={[styles.primaryBtnText, { color: theme.colors.onPrimary }]}>
                {t('common.done')}
              </Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  backgroundContainer: { ...StyleSheet.absoluteFillObject },
  background: { ...StyleSheet.absoluteFillObject },
  content: { flex: 1, justifyContent: 'space-between' },

  /* Header */
  headerNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    minHeight: 44,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center' },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandMark: {
    fontFamily: 'Montserrat_800ExtraBold',
    fontSize: 16,
    letterSpacing: 2.2,
  },
  navIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipBtn: {
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipText: {
    fontFamily: 'Montserrat_700Bold',
    fontSize: 12,
  },

  /* Step Body */
  mainContentWrapper: {
    flex: 1,
    paddingHorizontal: 20,
    justifyContent: 'center',
  },
  mainContent: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  animationContainer: {
    height: height * 0.3,
    width: width * 0.82,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  lottie: { width: '100%', height: '100%' },
  textCard: {
    width: '100%',
    paddingVertical: 24,
    paddingHorizontal: 22,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: 'center',
  },
  subtitle: {
    fontFamily: 'Montserrat_700Bold',
    fontSize: 10,
    letterSpacing: 1.8,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  title: {
    fontFamily: 'Montserrat_800ExtraBold',
    fontSize: 21,
    lineHeight: 28,
    textAlign: 'center',
    marginBottom: 10,
  },
  description: {
    fontFamily: 'Montserrat_500Medium',
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
  },
  termsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 18,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 14,
    borderWidth: 1,
  },
  termsBtnText: {
    fontFamily: 'Montserrat_700Bold',
    fontSize: 12,
  },
  acceptedContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
  },
  acceptedText: {
    color: '#10B981',
    fontFamily: 'Montserrat_700Bold',
    fontSize: 12,
  },

  /* Footer */
  footer: {
    width: '100%',
    paddingHorizontal: 20,
    gap: 14,
  },
  indicators: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 4,
  },
  indicatorContainer: { padding: 3 },
  indicator: { height: 6, borderRadius: 3, marginHorizontal: 3 },
  primaryBtn: {
    height: 52,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: {
    fontFamily: 'Montserrat_700Bold',
    fontSize: 15,
    letterSpacing: 0.3,
  },
  progressText: {
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: 11,
    textAlign: 'center',
  },

  /* Bottom Sheets */
  sheetOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'flex-end',
  },
  sheetContent: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  sheetHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 14,
  },
  sheetTitle: {
    fontFamily: 'Montserrat_700Bold',
    fontSize: 17,
    textAlign: 'center',
    marginBottom: 14,
  },
  agreementScroll: {
    maxHeight: 280,
    marginBottom: 18,
  },
  termsBody: {
    fontFamily: 'Montserrat_400Regular',
    fontSize: 13,
    lineHeight: 21,
  },
  sheetActionRow: {
    flexDirection: 'row',
    gap: 12,
  },
  sheetSecondaryBtn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetSecondaryText: {
    fontFamily: 'Montserrat_700Bold',
    fontSize: 13,
  },
  sheetPrimaryBtn: {
    flex: 1.3,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetPrimaryText: {
    fontFamily: 'Montserrat_700Bold',
    fontSize: 13,
  },
  prefRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  prefLabel: {
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: 14,
  },
  togglePill: {
    minWidth: 64,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  togglePillText: {
    fontFamily: 'Montserrat_700Bold',
    fontSize: 12,
  },
  settingsInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    gap: 10,
  },
  settingsInfoText: {
    fontFamily: 'Montserrat_500Medium',
    fontSize: 12,
    flex: 1,
    lineHeight: 18,
  },
});

export default OnboardingScreen;