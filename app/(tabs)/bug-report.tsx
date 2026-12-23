import React, { useState, useMemo } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  ToastAndroid,
  Platform,
  Alert,
  Linking,
  TouchableOpacity,
  Pressable,
} from 'react-native';
import {
  Text,
  TextInput,
  useTheme,
  ActivityIndicator,
} from 'react-native-paper';
import {
  Message,
  Document,
  InfoCircle,
  Copy,
  Warning2,
  Star1,
  Clock,
  Send2,
  TickCircle,
  ArrowLeft2,
} from 'iconsax-react-nativejs';
import * as ExpoClipboard from 'expo-clipboard';
import Constants from 'expo-constants';
import { Stack, useRouter } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { ThemedView } from '@/components/ThemedComponents';
import { useThemeContext } from '@/contexts/ThemeContext';
import { FontSizes } from '@/constants/FontSizes';
import { StatusBar } from 'expo-status-bar';

const EMAIL_ADDRESS = 'brianali427@gmail.com';
const GITHUB_ISSUES = 'https://github.com/brianali-codes/shiori/issues';
const MAX_DESCRIPTION_LENGTH = 1000;

export default function BugReportScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const theme = useTheme();
  const { theme: appTheme } = useThemeContext();
  const insets = useSafeAreaInsets();

  const isLight = appTheme === 'light';
  const surfaceBg = isLight ? 'rgba(0, 0, 0, 0.035)' : 'rgba(255, 255, 255, 0.05)';
  const subtleBorder = isLight ? 'rgba(0, 0, 0, 0.07)' : 'rgba(255, 255, 255, 0.08)';
  const textMuted = isLight ? 'rgba(0, 0, 0, 0.5)' : 'rgba(255, 255, 255, 0.55)';
  const iconBg = isLight ? 'rgba(0, 0, 0, 0.05)' : 'rgba(255, 255, 255, 0.08)';

  const floatingTabBarClearance = 60 + Math.max(insets.bottom + 8, 18) + 24;

  const bugCategories = useMemo(
    () => [
      { id: 'crash', label: t('bugReport.categories.crash'), icon: Warning2 },
      { id: 'ui', label: t('bugReport.categories.ui'), icon: Star1 },
      { id: 'feature', label: t('bugReport.categories.feature'), icon: Message },
      { id: 'performance', label: t('bugReport.categories.performance'), icon: Clock },
      { id: 'other', label: t('bugReport.categories.other'), icon: InfoCircle },
    ],
    [t]
  );

  const priorityLevels = useMemo(
    () => [
      { id: 'low', label: t('bugReport.priorities.low'), color: '#10B981' },
      { id: 'medium', label: t('bugReport.priorities.medium'), color: '#F59E0B' },
      { id: 'high', label: t('bugReport.priorities.high'), color: '#F97316' },
      { id: 'critical', label: t('bugReport.priorities.critical'), color: '#EF4444' },
    ],
    [t]
  );

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [email, setEmail] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedPriority, setPriority] = useState('medium');
  const [stepsToReproduce, setStepsToReproduce] = useState('');
  const [expectedBehavior, setExpectedBehavior] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isOpeningGitHub, setIsOpeningGitHub] = useState(false);
  const [isCopied, setIsCopied] = useState(false);

  const appVersion = Constants.expoConfig?.version || 'Unknown';
  const deviceInfo = `${Platform.OS} ${Platform.Version}`;

  const showToast = (message: string) => {
    if (Platform.OS === 'android') {
      ToastAndroid.show(message, ToastAndroid.SHORT);
    } else {
      Alert.alert(t('common.info'), message);
    }
  };

  const handleCopyEmail = async () => {
    await ExpoClipboard.setStringAsync(EMAIL_ADDRESS);
    showToast(t('bugReport.emailCopied'));
  };

  const handleCopyDeviceInfo = async () => {
    const deviceInfoText = `App Version: ${appVersion}\nDevice: ${deviceInfo}\nPlatform: ${Platform.OS} ${Platform.Version}`;
    await ExpoClipboard.setStringAsync(deviceInfoText);
    setIsCopied(true);
    showToast(t('bugReport.deviceInfoCopied'));
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleOpenGitHub = async () => {
    try {
      setIsOpeningGitHub(true);
      const canOpen = await Linking.canOpenURL(GITHUB_ISSUES);
      if (canOpen) {
        await Linking.openURL(GITHUB_ISSUES);
      }
    } catch {
      showToast(t('bugReport.githubOpenError'));
    } finally {
      setIsOpeningGitHub(false);
    }
  };

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setEmail('');
    setSelectedCategory('');
    setPriority('medium');
    setStepsToReproduce('');
    setExpectedBehavior('');
  };

  const buildReportBody = () => {
    const sections = [
      `Category: ${selectedCategory}`,
      `Priority: ${selectedPriority}`,
      '',
      'Description:',
      description.trim(),
    ];

    if (stepsToReproduce.trim()) {
      sections.push('', 'Steps to Reproduce:', stepsToReproduce.trim());
    }
    if (expectedBehavior.trim()) {
      sections.push('', 'Expected Behavior:', expectedBehavior.trim());
    }
    if (email.trim()) {
      sections.push('', `Reply Email: ${email.trim()}`);
    }

    sections.push('', '---', `App Version: ${appVersion}`, `Device: ${deviceInfo}`);
    return sections.join('\n');
  };

  const handleSubmit = async () => {
    if (!title.trim() || !description.trim() || !selectedCategory) {
      showToast(t('bugReport.requiredFieldsError'));
      return;
    }

    setIsSubmitting(true);
    const subject = `[Shiori ${selectedCategory.toUpperCase()}] ${title.trim()}`;
    const body = buildReportBody();
    const mailtoUrl = `mailto:${EMAIL_ADDRESS}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    const githubIssueUrl = `${GITHUB_ISSUES}/new?title=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

    try {
      const canOpenMail = await Linking.canOpenURL(mailtoUrl);
      if (canOpenMail) {
        await Linking.openURL(mailtoUrl);
        resetForm();
      } else {
        Alert.alert(
          t('bugReport.title'),
          'No email app was found on this device. Open a pre-filled GitHub issue or copy the report instead?',
          [
            {
              text: 'Copy Report',
              onPress: async () => {
                await ExpoClipboard.setStringAsync(`${subject}\n\n${body}`);
                showToast(t('common.copied'));
              },
            },
            {
              text: 'GitHub Issue',
              onPress: () => Linking.openURL(githubIssueUrl).catch(() => {}),
            },
            { text: t('common.cancel'), style: 'cancel' },
          ]
        );
      }
    } catch {
      await Linking.openURL(githubIssueUrl).catch(() => showToast(t('bugReport.githubOpenError')));
    } finally {
      setIsSubmitting(false);
    }
  };

  const isFormValid = Boolean(title && description && selectedCategory);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ThemedView style={styles.container}>
        <StatusBar style={isLight ? 'dark' : 'light'} />
        <Stack.Screen options={{ headerShown: false }} />

        {/* Editorial Top Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <TouchableOpacity
              style={[styles.backBtn, { backgroundColor: surfaceBg, borderColor: subtleBorder }]}
              onPress={() => router.back()}
              activeOpacity={0.75}
            >
              <ArrowLeft2 size={18} color={theme.colors.onSurface} variant="Outline" />
            </TouchableOpacity>
            <View>
              <Text style={[styles.headerTitle, { color: theme.colors.onSurface }]}>
                {t('bugReport.title').toUpperCase()}
              </Text>
              <Text style={[styles.headerSubtitle, { color: textMuted }]}>
                FEEDBACK & DIAGNOSTICS
              </Text>
            </View>
          </View>
        </View>

        <ScrollView
          style={styles.scrollView}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: floatingTabBarClearance },
          ]}
        >
          {/* Hero Banner */}
          <View style={[styles.heroCard, { backgroundColor: surfaceBg, borderColor: subtleBorder }]}>
            <View style={[styles.iconHeaderBg, { backgroundColor: theme.colors.primaryContainer }]}>
              <InfoCircle size={24} color={theme.colors.primary} variant="Bold" />
            </View>
            <View style={styles.heroTextContainer}>
              <Text style={[styles.heroTitle, { color: theme.colors.onSurface }]}>
                {t('bugReport.heroTitle')}
              </Text>
              <Text style={[styles.heroSubtitle, { color: textMuted }]}>
                {t('bugReport.heroSubtitle')}
              </Text>
            </View>
          </View>

          {/* Main Form Card */}
          <View style={[styles.card, { backgroundColor: surfaceBg, borderColor: subtleBorder }]}>
            <Text style={[styles.inputLabel, { color: textMuted }]}>
              {t('bugReport.category').toUpperCase()} <Text style={{ color: theme.colors.error }}>*</Text>
            </Text>
            <View style={styles.categoryGrid}>
              {bugCategories.map((category) => {
                const IconComponent = category.icon;
                const isSelected = selectedCategory === category.id;
                return (
                  <Pressable
                    key={category.id}
                    onPress={() => setSelectedCategory(category.id)}
                    style={({ pressed }) => [
                      styles.categoryCard,
                      {
                        borderColor: isSelected ? theme.colors.primary : subtleBorder,
                        backgroundColor: isSelected ? theme.colors.primaryContainer : iconBg,
                        opacity: pressed ? 0.8 : 1,
                      },
                    ]}
                  >
                    <IconComponent
                      size={17}
                      color={isSelected ? theme.colors.primary : textMuted}
                      variant={isSelected ? 'Bold' : 'Outline'}
                    />
                    <Text
                      style={[
                        styles.categoryText,
                        {
                          color: isSelected ? theme.colors.primary : theme.colors.onSurface,
                          fontFamily: isSelected ? 'Montserrat_700Bold' : 'Montserrat_500Medium',
                        },
                      ]}
                    >
                      {category.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.inputLabel, { color: textMuted }]}>
              {t('bugReport.priorityLevel').toUpperCase()}
            </Text>
            <View
              style={[
                styles.prioritySegmentContainer,
                { borderColor: subtleBorder, backgroundColor: iconBg },
              ]}
            >
              {priorityLevels.map((priority) => {
                const isSelected = selectedPriority === priority.id;
                return (
                  <TouchableOpacity
                    key={priority.id}
                    activeOpacity={0.75}
                    onPress={() => setPriority(priority.id)}
                    style={[
                      styles.priorityItem,
                      isSelected && {
                        backgroundColor: priority.color + '22',
                        borderColor: priority.color,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.priorityDot,
                        { backgroundColor: isSelected ? priority.color : textMuted },
                      ]}
                    />
                    <Text
                      style={[
                        styles.priorityText,
                        {
                          color: isSelected ? priority.color : textMuted,
                          fontFamily: isSelected ? 'Montserrat_700Bold' : 'Montserrat_500Medium',
                        },
                      ]}
                    >
                      {priority.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.formFields}>
              <TextInput
                label={t('bugReport.bugTitleLabel')}
                value={title}
                onChangeText={setTitle}
                mode="outlined"
                outlineStyle={styles.inputOutline}
                style={styles.input}
                placeholder={t('bugReport.bugTitlePlaceholder')}
              />

              <View>
                <TextInput
                  label={t('bugReport.descriptionLabel')}
                  value={description}
                  onChangeText={setDescription}
                  mode="outlined"
                  multiline
                  numberOfLines={4}
                  maxLength={MAX_DESCRIPTION_LENGTH}
                  outlineStyle={styles.inputOutline}
                  style={styles.input}
                  placeholder={t('bugReport.descriptionPlaceholder')}
                />
                <Text style={[styles.charCount, { color: textMuted }]}>
                  {description.length}/{MAX_DESCRIPTION_LENGTH}
                </Text>
              </View>

              <TextInput
                label={t('bugReport.stepsLabel')}
                value={stepsToReproduce}
                onChangeText={setStepsToReproduce}
                mode="outlined"
                multiline
                numberOfLines={3}
                outlineStyle={styles.inputOutline}
                style={styles.input}
                placeholder={t('bugReport.stepsPlaceholder')}
              />

              <TextInput
                label={t('bugReport.expectedLabel')}
                value={expectedBehavior}
                onChangeText={setExpectedBehavior}
                mode="outlined"
                multiline
                numberOfLines={2}
                outlineStyle={styles.inputOutline}
                style={styles.input}
                placeholder={t('bugReport.expectedPlaceholder')}
              />

              <TextInput
                label={t('bugReport.emailLabel')}
                value={email}
                onChangeText={setEmail}
                mode="outlined"
                outlineStyle={styles.inputOutline}
                style={styles.input}
                placeholder={t('bugReport.emailPlaceholder')}
                keyboardType="email-address"
              />
            </View>

            <TouchableOpacity
              style={[
                styles.submitBtn,
                {
                  backgroundColor: isFormValid ? theme.colors.primary : iconBg,
                  opacity: isSubmitting ? 0.7 : 1,
                },
              ]}
              onPress={handleSubmit}
              disabled={isSubmitting || !isFormValid}
              activeOpacity={0.85}
            >
              {isSubmitting ? (
                <ActivityIndicator size="small" color={theme.colors.onPrimary} />
              ) : (
                <>
                  <Send2
                    size={18}
                    color={isFormValid ? theme.colors.onPrimary : textMuted}
                    variant="Bold"
                  />
                  <Text
                    style={[
                      styles.submitBtnText,
                      { color: isFormValid ? theme.colors.onPrimary : textMuted },
                    ]}
                  >
                    {t('bugReport.submit')}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          {/* Alternative Reporting */}
          <View style={[styles.card, { backgroundColor: surfaceBg, borderColor: subtleBorder }]}>
            <Text style={[styles.inputLabel, { color: textMuted, marginBottom: 12 }]}>
              {t('bugReport.altReporting').toUpperCase()}
            </Text>

            <TouchableOpacity style={styles.contactRow} onPress={handleCopyEmail} activeOpacity={0.7}>
              <View style={[styles.contactIconBg, { backgroundColor: iconBg }]}>
                <Message size={18} color={theme.colors.primary} variant="Outline" />
              </View>
              <View style={styles.contactTextContainer}>
                <Text style={[styles.contactTitle, { color: theme.colors.onSurface }]}>
                  {t('bugReport.directEmail')}
                </Text>
                <Text style={[styles.contactSubtitle, { color: textMuted }]}>{EMAIL_ADDRESS}</Text>
              </View>
              <Copy size={18} color={textMuted} />
            </TouchableOpacity>

            <View style={[styles.rowDivider, { backgroundColor: subtleBorder }]} />

            <TouchableOpacity style={styles.contactRow} onPress={handleOpenGitHub} activeOpacity={0.7}>
              <View style={[styles.contactIconBg, { backgroundColor: iconBg }]}>
                <Document size={18} color={theme.colors.primary} variant="Outline" />
              </View>
              <View style={styles.contactTextContainer}>
                <Text style={[styles.contactTitle, { color: theme.colors.onSurface }]}>
                  {t('bugReport.githubIssues')}
                </Text>
                <Text style={[styles.contactSubtitle, { color: textMuted }]}>
                  {t('bugReport.githubSubtitle')}
                </Text>
              </View>
              {isOpeningGitHub ? (
                <ActivityIndicator size={18} color={theme.colors.primary} />
              ) : (
                <InfoCircle size={18} color={textMuted} />
              )}
            </TouchableOpacity>
          </View>

          {/* Diagnostic Context */}
          <View style={[styles.card, { backgroundColor: surfaceBg, borderColor: subtleBorder }]}>
            <View style={styles.deviceHeader}>
              <Text style={[styles.inputLabel, { color: textMuted, marginBottom: 0 }]}>
                {t('bugReport.diagnosticContext').toUpperCase()}
              </Text>
              <TouchableOpacity
                onPress={handleCopyDeviceInfo}
                style={styles.copyBadgeBtn}
                activeOpacity={0.7}
              >
                {isCopied ? (
                  <TickCircle size={15} color={theme.colors.primary} variant="Bold" />
                ) : (
                  <Copy size={15} color={theme.colors.primary} />
                )}
                <Text style={[styles.copyBadgeText, { color: theme.colors.primary }]}>
                  {isCopied ? t('common.copied') : t('common.copy')}
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.badgeRow}>
              <View style={[styles.infoBadge, { borderColor: subtleBorder, backgroundColor: iconBg }]}>
                <Text style={[styles.infoBadgeText, { color: textMuted }]}>App v{appVersion}</Text>
              </View>
              <View style={[styles.infoBadge, { borderColor: subtleBorder, backgroundColor: iconBg }]}>
                <Text style={[styles.infoBadgeText, { color: textMuted }]}>{deviceInfo}</Text>
              </View>
            </View>
          </View>
        </ScrollView>
      </ThemedView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  container: { flex: 1 },
  scrollView: { flex: 1 },

  /* Header */
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 14,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: 'Montserrat_800ExtraBold',
    fontSize: FontSizes.h4 + 1,
    letterSpacing: 1.5,
  },
  headerSubtitle: {
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: 9,
    letterSpacing: 2,
    marginTop: 2,
  },

  scrollContent: {
    paddingHorizontal: 16,
    gap: 16,
  },
  heroCard: {
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  iconHeaderBg: {
    width: 46,
    height: 46,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  heroTextContainer: { flex: 1 },
  heroTitle: {
    fontSize: 15,
    fontFamily: 'Montserrat_700Bold',
  },
  heroSubtitle: {
    fontSize: 12,
    fontFamily: 'Montserrat_500Medium',
    marginTop: 2,
    lineHeight: 18,
  },
  card: {
    padding: 18,
    borderRadius: 22,
    borderWidth: 1,
  },
  inputLabel: {
    fontSize: 10,
    fontFamily: 'Montserrat_700Bold',
    letterSpacing: 1.4,
    marginBottom: 10,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 20,
  },
  categoryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
    gap: 7,
  },
  categoryText: { fontSize: 12 },
  prioritySegmentContainer: {
    flexDirection: 'row',
    borderRadius: 14,
    borderWidth: 1,
    padding: 4,
    gap: 4,
    marginBottom: 20,
  },
  priorityItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 10,
    gap: 5,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  priorityDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  priorityText: { fontSize: 11 },
  formFields: { gap: 6 },
  input: { backgroundColor: 'transparent' },
  inputOutline: { borderRadius: 14 },
  charCount: {
    textAlign: 'right',
    fontFamily: 'Montserrat_500Medium',
    fontSize: 11,
    marginTop: 4,
    marginBottom: 6,
  },
  submitBtn: {
    marginTop: 14,
    height: 50,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  submitBtnText: {
    fontFamily: 'Montserrat_700Bold',
    fontSize: 14,
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    gap: 12,
  },
  rowDivider: {
    height: 1,
    marginLeft: 50,
  },
  contactIconBg: {
    width: 38,
    height: 38,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  contactTextContainer: { flex: 1 },
  contactTitle: {
    fontSize: 14,
    fontFamily: 'Montserrat_600SemiBold',
  },
  contactSubtitle: {
    fontSize: 12,
    fontFamily: 'Montserrat_500Medium',
    marginTop: 2,
  },
  deviceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  copyBadgeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  copyBadgeText: {
    fontSize: 12,
    fontFamily: 'Montserrat_700Bold',
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  infoBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  infoBadgeText: {
    fontSize: 11,
    fontFamily: 'Montserrat_600SemiBold',
  },
});