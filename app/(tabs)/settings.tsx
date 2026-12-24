import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
  TouchableOpacity,
  Alert,
  Platform,
  Linking,
  ToastAndroid,
  Modal,
} from 'react-native';
import {
  Text,
  Avatar,
  Button,
  Surface,
  useTheme,
  Dialog,
  Portal,
  TextInput,
  ActivityIndicator,
} from 'react-native-paper';
import {
  Setting2,
  InfoCircle,
  ArrowRight2,
  Star,
  Message,
  Share,
  Coffee,
  Global,
  TickCircle,
} from 'iconsax-react-nativejs';
import { ThemedView } from '@/components/ThemedComponents';
import { useThemeContext } from '../../contexts/ThemeContext';
import { useFavorites } from '@/contexts/FavoritesContext';
import { wallhavenAPI } from '../services/wallhaven';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFontSizeContext } from '@/contexts/FontSizeContext';
import { FontSizes } from '@/constants/FontSizes';
import { useTranslation } from 'react-i18next';
import {
  LANGUAGE_META,
  LANGUAGE_STORAGE_KEY,
  SUPPORTED_LANGUAGES,
  setAppLanguage,
  type LanguagePreference,
} from '@/src/i18n';

interface SettingsRowProps {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  onPress: () => void;
  showDivider?: boolean;
  dividerColor: string;
  iconBg: string;
  textColor: string;
  mutedColor: string;
}

const SettingsRow: React.FC<SettingsRowProps> = ({
  icon,
  title,
  subtitle,
  onPress,
  showDivider = true,
  dividerColor,
  iconBg,
  textColor,
  mutedColor,
}) => (
  <>
    <TouchableOpacity style={styles.row} onPress={onPress} activeOpacity={0.7}>
      <View style={[styles.rowIconBox, { backgroundColor: iconBg }]}>{icon}</View>
      <View style={styles.rowTextCol}>
        <Text style={[styles.rowTitle, { color: textColor }]}>{title}</Text>
        {subtitle ? (
          <Text style={[styles.rowSubtitle, { color: mutedColor }]} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      <ArrowRight2 size={16} color={mutedColor} variant="Outline" />
    </TouchableOpacity>
    {showDivider && <View style={[styles.rowDivider, { backgroundColor: dividerColor }]} />}
  </>
);

export default function SettingsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { theme: appTheme } = useThemeContext();
  const { clearFavorites } = useFavorites();
  const paperTheme = useTheme();
  const insets = useSafeAreaInsets();
  const fontSizeContext = useFontSizeContext();
  const { fontSizes } = fontSizeContext;
  const fontSizeContextRef = useRef(fontSizeContext);

  const isLight = appTheme === 'light';
  const surfaceBg = isLight ? 'rgba(0, 0, 0, 0.035)' : 'rgba(255, 255, 255, 0.05)';
  const subtleBorder = isLight ? 'rgba(0, 0, 0, 0.07)' : 'rgba(255, 255, 255, 0.08)';
  const textMuted = isLight ? 'rgba(0, 0, 0, 0.5)' : 'rgba(255, 255, 255, 0.55)';
  const iconBg = isLight ? 'rgba(0, 0, 0, 0.05)' : 'rgba(255, 255, 255, 0.08)';

  const floatingTabBarClearance = 56 + Math.max(insets.bottom + 8, 18) + 24;

  useEffect(() => {
    fontSizeContextRef.current = fontSizeContext;
  }, [fontSizeContext]);

  const [languagePref, setLanguagePref] = useState<LanguagePreference>('system');
  const [languageSheetVisible, setLanguageSheetVisible] = useState(false);
  const [fontSizeSheetVisible, setFontSizeSheetVisible] = useState(false);

  const [authState, setAuthState] = useState({
    username: 'Shiori',
    apiKey: '',
    loading: false,
    hasApiKey: false,
    wallhavenAuthVisible: false,
    profileImage: null as string | null,
  });

  const [fontSizeSetting, setFontSizeSetting] = useState<'small' | 'medium' | 'large'>('small');
  const [applyingFontSize, setApplyingFontSize] = useState(false);

  const [manualKeyDialogVisible, setManualKeyDialogVisible] = useState(false);
  const [inputApiKey, setInputApiKey] = useState('');

  const [clearFavoritesDialogVisible, setClearFavoritesDialogVisible] = useState(false);
  const [aboutDialogVisible, setAboutDialogVisible] = useState(false);
  const [rateAppDialogVisible, setRateAppDialogVisible] = useState(false);

  const updateAuthState = useCallback((updates: Partial<typeof authState>) => {
    setAuthState((prev) => ({ ...prev, ...updates }));
  }, []);

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const savedLang = await AsyncStorage.getItem(LANGUAGE_STORAGE_KEY);
        if (savedLang) setLanguagePref(savedLang as LanguagePreference);

        const savedFontSize = await AsyncStorage.getItem('fontSizeOption');
        if (savedFontSize === 'small' || savedFontSize === 'medium' || savedFontSize === 'large') {
          setFontSizeSetting(savedFontSize);
        }

        const savedKey = await AsyncStorage.getItem('wallhavenApiKey');
        if (savedKey) {
          wallhavenAPI.setApiKey(savedKey);
          const savedUsername = await AsyncStorage.getItem('wallhavenUsername');
          updateAuthState({
            hasApiKey: true,
            username: savedUsername || 'Shiori',
          });
        }
      } catch (error) {
        console.error('Failed to load settings:', error);
      }
    };

    loadSettings();
  }, [updateAuthState]);

  const handleLanguageChange = async (pref: LanguagePreference) => {
    await setAppLanguage(pref);
    setLanguagePref(pref);
    setLanguageSheetVisible(false);
    if (Platform.OS === 'android') {
      ToastAndroid.show(t('settings.languageUpdated'), ToastAndroid.SHORT);
    }
  };

  const currentLanguageLabel =
    languagePref === 'system'
      ? t('settings.systemDefault')
      : LANGUAGE_META[languagePref].nativeLabel;

  const handleFontSizeChange = async (value: 'small' | 'medium' | 'large') => {
    setFontSizeSheetVisible(false);
    setApplyingFontSize(true);
    try {
      await AsyncStorage.setItem('fontSizeOption', value);
      setFontSizeSetting(value);
      setTimeout(() => {
        setApplyingFontSize(false);
        fontSizeContextRef.current?.setFontSize(value);
        if (Platform.OS === 'android') {
          ToastAndroid.show(t('settings.fontSizeUpdated'), ToastAndroid.SHORT);
        }
      }, 450);
    } catch (error) {
      console.error('Failed to save font size setting:', error);
      setApplyingFontSize(false);
    }
  };

  const handleSignOut = async () => {
    try {
      updateAuthState({ loading: true });
      await AsyncStorage.multiRemove(['wallhavenApiKey', 'wallhavenUsername']);
      updateAuthState({
        username: 'Shiori',
        apiKey: '',
        loading: false,
        hasApiKey: false,
        profileImage: null,
      });
      wallhavenAPI.setApiKey('');
      Alert.alert(t('common.success'), 'You have been signed out successfully.', [{ text: t('common.ok') }]);
    } catch (error) {
      console.error('Failed to sign out:', error);
      Alert.alert(t('common.error'), 'Failed to sign out. Please try again.', [{ text: t('common.ok') }]);
      updateAuthState({ loading: false });
    }
  };

  const handleClearFavorites = async () => {
    try {
      await clearFavorites();
      router.push('/(tabs)/favorites');
      if (Platform.OS === 'android') {
        ToastAndroid.show(t('settings.favoritesCleared'), ToastAndroid.SHORT);
      } else {
        Alert.alert(t('common.success'), t('settings.favoritesCleared'));
      }
    } catch (error) {
      console.error('Failed to clear favorites:', error);
    } finally {
      setClearFavoritesDialogVisible(false);
    }
  };

  const handleManualApiKeySave = async () => {
    if (!inputApiKey.trim()) {
      Alert.alert(t('common.error'), 'Please enter a valid API key', [{ text: t('common.ok') }]);
      return;
    }

    try {
      updateAuthState({ loading: true });
      wallhavenAPI.setApiKey(inputApiKey);
      const userSettings = await wallhavenAPI.getUserSettings();
      await AsyncStorage.setItem('wallhavenApiKey', inputApiKey);

      if (userSettings?.username) {
        await AsyncStorage.setItem('wallhavenUsername', userSettings.username);
        updateAuthState({ username: userSettings.username, apiKey: '', loading: false, hasApiKey: true });
      } else {
        updateAuthState({ apiKey: '', loading: false, hasApiKey: true });
      }

      Alert.alert(t('common.success'), 'API key validated and saved successfully!', [{ text: t('common.ok') }]);
    } catch (error) {
      console.error('API validation failed:', error);
      updateAuthState({ loading: false });
      Alert.alert(t('common.error'), 'Please check your API key and try again.', [{ text: t('common.ok') }]);
    } finally {
      setInputApiKey('');
      setManualKeyDialogVisible(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ThemedView style={styles.container}>
        <StatusBar style={isLight ? 'dark' : 'light'} />
        <Stack.Screen options={{ headerShown: false }} />

        <View style={styles.header}>
          <View>
            <Text style={[styles.headerTitle, { color: paperTheme.colors.onSurface }]}>
              {t('settings.title').toUpperCase()}
            </Text>
            <Text style={[styles.headerSubtitle, { color: textMuted }]}>SHIORI • V1.2.0</Text>
          </View>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: floatingTabBarClearance }]}
        >
          <View style={[styles.profileCard, { backgroundColor: surfaceBg, borderColor: subtleBorder }]}>
            <View style={styles.profileRow}>
              <Avatar.Image
                size={54}
                source={
                  authState.profileImage
                    ? { uri: authState.profileImage }
                    : require('@/assets/images/shiori.png')
                }
                style={{ backgroundColor: paperTheme.colors.primaryContainer }}
              />
              <View style={styles.profileText}>
                <Text style={[styles.profileName, { color: paperTheme.colors.onSurface }]}>
                  {authState.username}
                </Text>
                <Text style={[styles.profileSub, { color: textMuted }]}>
                  {authState.hasApiKey ? t('settings.apiKeyConnected') : t('settings.subtitleDefault')}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              style={[styles.profileActionBtn, { backgroundColor: paperTheme.colors.primary }]}
              onPress={
                authState.hasApiKey
                  ? handleSignOut
                  : () => Linking.openURL('https://brian-ali.netlify.app/')
              }
              disabled={authState.loading}
              activeOpacity={0.85}
            >
              {authState.loading ? (
                <ActivityIndicator size="small" color={paperTheme.colors.onPrimary} />
              ) : (
                <Text style={[styles.profileActionText, { color: paperTheme.colors.onPrimary }]}>
                  {authState.hasApiKey ? t('settings.signOut') : t('settings.aboutMe')}
                </Text>
              )}
            </TouchableOpacity>
          </View>

          <Text style={[styles.groupLabel, { color: textMuted }]}>
            {t('settings.sections.appearance')}
          </Text>
          <View style={[styles.groupCard, { backgroundColor: surfaceBg, borderColor: subtleBorder }]}>
            <SettingsRow
              icon={<Global size={18} color={paperTheme.colors.primary} variant="Outline" />}
              title={t('settings.language')}
              subtitle={currentLanguageLabel}
              onPress={() => setLanguageSheetVisible(true)}
              dividerColor={subtleBorder}
              iconBg={iconBg}
              textColor={paperTheme.colors.onSurface}
              mutedColor={textMuted}
            />
            <SettingsRow
              icon={<Setting2 size={18} color={paperTheme.colors.primary} variant="Outline" />}
              title={t('settings.fontSize')}
              subtitle={t('settings.fontSizeDesc', {
                size: t(`settings.fontSizes.${fontSizeSetting}`),
              })}
              onPress={() => setFontSizeSheetVisible(true)}
              showDivider={false}
              dividerColor={subtleBorder}
              iconBg={iconBg}
              textColor={paperTheme.colors.onSurface}
              mutedColor={textMuted}
            />
          </View>

          <Text style={[styles.groupLabel, { color: textMuted }]}>
            {t('settings.sections.quickLinks')}
          </Text>
          <View style={[styles.groupCard, { backgroundColor: surfaceBg, borderColor: subtleBorder }]}>
            <SettingsRow
              icon={<Star size={18} color={paperTheme.colors.primary} variant="Outline" />}
              title={t('favorites.title')}
              subtitle={t('settings.favoritesDesc')}
              onPress={() => router.push('/favorites')}
              dividerColor={subtleBorder}
              iconBg={iconBg}
              textColor={paperTheme.colors.onSurface}
              mutedColor={textMuted}
            />
            <SettingsRow
              icon={<InfoCircle size={18} color={paperTheme.colors.primary} variant="Outline" />}
              title={t('bugReport.title')}
              subtitle={t('settings.reportBugDesc')}
              onPress={() => router.push('/bug-report')}
              showDivider={false}
              dividerColor={subtleBorder}
              iconBg={iconBg}
              textColor={paperTheme.colors.onSurface}
              mutedColor={textMuted}
            />
          </View>

          <Text style={[styles.groupLabel, { color: textMuted }]}>
            {t('settings.sections.sharing')}
          </Text>
          <View style={[styles.groupCard, { backgroundColor: surfaceBg, borderColor: subtleBorder }]}>
            <SettingsRow
              icon={<Share size={18} color={paperTheme.colors.primary} variant="Outline" />}
              title={t('settings.shareToPc')}
              subtitle={t('settings.shareToPcDesc')}
              onPress={() => {
                if (Platform.OS === 'android') {
                  ToastAndroid.show(t('settings.comingSoonBody'), ToastAndroid.SHORT);
                } else {
                  Alert.alert(t('settings.comingSoonTitle'), t('settings.comingSoonBody'));
                }
              }}
              showDivider={false}
              dividerColor={subtleBorder}
              iconBg={iconBg}
              textColor={paperTheme.colors.onSurface}
              mutedColor={textMuted}
            />
          </View>

          <Text style={[styles.groupLabel, { color: textMuted }]}>
            {t('settings.sections.about')}
          </Text>
          <View style={[styles.groupCard, { backgroundColor: surfaceBg, borderColor: subtleBorder }]}>
            <SettingsRow
              icon={<InfoCircle size={18} color={paperTheme.colors.primary} variant="Outline" />}
              title={t('settings.aboutShiori')}
              subtitle="Version 1.1.0"
              onPress={() => setAboutDialogVisible(true)}
              dividerColor={subtleBorder}
              iconBg={iconBg}
              textColor={paperTheme.colors.onSurface}
              mutedColor={textMuted}
            />
            <SettingsRow
              icon={<Star size={18} color={paperTheme.colors.primary} variant="Outline" />}
              title={t('settings.rateApp')}
              subtitle={t('settings.rateAppDesc')}
              onPress={() => setRateAppDialogVisible(true)}
              dividerColor={subtleBorder}
              iconBg={iconBg}
              textColor={paperTheme.colors.onSurface}
              mutedColor={textMuted}
            />
            <SettingsRow
              icon={<Message size={18} color={paperTheme.colors.primary} variant="Outline" />}
              title={t('settings.contactUs')}
              subtitle={t('settings.contactUsDesc')}
              onPress={() => router.push('/(tabs)/bug-report')}
              dividerColor={subtleBorder}
              iconBg={iconBg}
              textColor={paperTheme.colors.onSurface}
              mutedColor={textMuted}
            />
            <SettingsRow
              icon={<Coffee size={18} color={paperTheme.colors.primary} variant="Outline" />}
              title={t('settings.buyCoffee')}
              subtitle={t('settings.buyCoffeeDesc')}
              onPress={() => Linking.openURL('https://www.ko-fi.com/brianalicodes')}
              showDivider={false}
              dividerColor={subtleBorder}
              iconBg={iconBg}
              textColor={paperTheme.colors.onSurface}
              mutedColor={textMuted}
            />
          </View>
        </ScrollView>

        <Modal
          visible={languageSheetVisible}
          transparent={true}
          animationType="slide"
          onRequestClose={() => setLanguageSheetVisible(false)}
        >
          <TouchableOpacity
            style={styles.sheetOverlay}
            activeOpacity={1}
            onPress={() => setLanguageSheetVisible(false)}
          >
            <View
              style={[
                styles.sheetContent,
                {
                  backgroundColor: paperTheme.colors.elevation.level3,
                  borderColor: subtleBorder,
                  paddingBottom: Math.max(insets.bottom + 16, 26),
                },
              ]}
              onStartShouldSetResponder={() => true}
            >
              <View style={[styles.sheetHandle, { backgroundColor: subtleBorder }]} />
              <Text style={[styles.sheetTitle, { color: paperTheme.colors.onSurface }]}>
                {t('settings.language')}
              </Text>

              <ScrollView style={{ maxHeight: 360 }} showsVerticalScrollIndicator={false}>
                {(['system', ...SUPPORTED_LANGUAGES] as LanguagePreference[]).map((code) => {
                  const isSelected = languagePref === code;
                  const label =
                    code === 'system'
                      ? t('settings.systemDefault')
                      : `${LANGUAGE_META[code].nativeLabel} (${LANGUAGE_META[code].label})`;

                  return (
                    <TouchableOpacity
                      key={code}
                      style={[
                        styles.sheetOption,
                        {
                          backgroundColor: isSelected ? paperTheme.colors.primaryContainer : surfaceBg,
                          borderColor: isSelected ? paperTheme.colors.primary : subtleBorder,
                        },
                      ]}
                      onPress={() => handleLanguageChange(code)}
                      activeOpacity={0.8}
                    >
                      <Text
                        style={[
                          styles.sheetOptionText,
                          {
                            color: isSelected
                              ? paperTheme.colors.onPrimaryContainer
                              : paperTheme.colors.onSurface,
                          },
                        ]}
                      >
                        {label}
                      </Text>
                      {isSelected && (
                        <TickCircle size={18} color={paperTheme.colors.primary} variant="Bold" />
                      )}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          </TouchableOpacity>
        </Modal>

        <Modal
          visible={fontSizeSheetVisible}
          transparent={true}
          animationType="slide"
          onRequestClose={() => setFontSizeSheetVisible(false)}
        >
          <TouchableOpacity
            style={styles.sheetOverlay}
            activeOpacity={1}
            onPress={() => setFontSizeSheetVisible(false)}
          >
            <View
              style={[
                styles.sheetContent,
                {
                  backgroundColor: paperTheme.colors.elevation.level3,
                  borderColor: subtleBorder,
                  paddingBottom: Math.max(insets.bottom + 16, 26),
                },
              ]}
              onStartShouldSetResponder={() => true}
            >
              <View style={[styles.sheetHandle, { backgroundColor: subtleBorder }]} />
              <Text style={[styles.sheetTitle, { color: paperTheme.colors.onSurface }]}>
                {t('settings.fontSize')}
              </Text>

              {(['small', 'medium', 'large'] as const).map((size) => {
                const isSelected = fontSizeSetting === size;
                const previewSize = size === 'small' ? 13 : size === 'medium' ? 16 : 20;
                return (
                  <TouchableOpacity
                    key={size}
                    style={[
                      styles.sheetOption,
                      {
                        backgroundColor: isSelected ? paperTheme.colors.primaryContainer : surfaceBg,
                        borderColor: isSelected ? paperTheme.colors.primary : subtleBorder,
                      },
                    ]}
                    onPress={() => handleFontSizeChange(size)}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.sheetOptionText,
                        {
                          color: isSelected
                            ? paperTheme.colors.onPrimaryContainer
                            : paperTheme.colors.onSurface,
                        },
                      ]}
                    >
                      {t(`settings.fontSizes.${size}`)}
                    </Text>
                    <Text
                      style={{
                        fontFamily: 'Montserrat_700Bold',
                        fontSize: previewSize,
                        color: isSelected ? paperTheme.colors.primary : textMuted,
                      }}
                    >
                      Aa
                    </Text>
                  </TouchableOpacity>
                );
              })}

              <Text style={[styles.sheetHint, { color: textMuted }]}>
                {t('settings.fontSizeHelp')}
              </Text>
            </View>
          </TouchableOpacity>
        </Modal>

        <Portal>
          <Dialog
            visible={manualKeyDialogVisible}
            onDismiss={() => setManualKeyDialogVisible(false)}
            style={styles.dialog}
          >
            <Dialog.Title style={{ fontFamily: 'Montserrat_700Bold' }}>Enter API Key</Dialog.Title>
            <Dialog.Content>
              <TextInput
                label="API Key"
                value={inputApiKey}
                onChangeText={setInputApiKey}
                mode="outlined"
                secureTextEntry
              />
            </Dialog.Content>
            <Dialog.Actions>
              <Button onPress={() => setManualKeyDialogVisible(false)}>{t('common.cancel')}</Button>
              <Button
                onPress={handleManualApiKeySave}
                loading={authState.loading}
                disabled={authState.loading}
              >
                {t('common.save')}
              </Button>
            </Dialog.Actions>
          </Dialog>

          <Dialog
            visible={clearFavoritesDialogVisible}
            onDismiss={() => setClearFavoritesDialogVisible(false)}
            style={styles.dialog}
          >
            <Dialog.Title style={{ fontFamily: 'Montserrat_700Bold' }}>
              {t('settings.clearFavoritesTitle')}
            </Dialog.Title>
            <Dialog.Content>
              <Text style={{ fontFamily: 'Montserrat_400Regular' }}>
                {t('settings.clearFavoritesBody')}
              </Text>
            </Dialog.Content>
            <Dialog.Actions>
              <Button onPress={() => setClearFavoritesDialogVisible(false)}>{t('common.cancel')}</Button>
              <Button onPress={handleClearFavorites} textColor={paperTheme.colors.error}>
                {t('common.clear')}
              </Button>
            </Dialog.Actions>
          </Dialog>

          <Dialog
            visible={aboutDialogVisible}
            onDismiss={() => setAboutDialogVisible(false)}
            style={styles.dialog}
          >
            <Dialog.Title style={{ textAlign: 'center', fontFamily: 'Montserrat_700Bold' }}>
              {t('settings.aboutShiori')}
            </Dialog.Title>
            <Dialog.Content>
              <View style={{ alignItems: 'center', paddingVertical: 6 }}>
                <Text style={{ fontFamily: 'Montserrat_600SemiBold', marginBottom: 6 }}>
                  Version 1.1.0
                </Text>
                <Text
                  style={{
                    fontFamily: 'Montserrat_400Regular',
                    color: textMuted,
                    textAlign: 'center',
                    marginBottom: 14,
                    lineHeight: 20,
                  }}
                >
                  {t('settings.aboutDesc')}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Star variant="Broken" size={18} color={paperTheme.colors.primary} />
                  <Text style={{ fontFamily: 'Montserrat_500Medium', color: textMuted }}>
                    {t('settings.openSource')}
                  </Text>
                </View>
              </View>
            </Dialog.Content>
            <Dialog.Actions style={{ justifyContent: 'center', paddingBottom: 14 }}>
              <Button
                mode="contained"
                onPress={() => setAboutDialogVisible(false)}
                style={{ minWidth: 110, borderRadius: 14 }}
              >
                {t('common.close')}
              </Button>
            </Dialog.Actions>
          </Dialog>

          <Dialog
            visible={rateAppDialogVisible}
            onDismiss={() => setRateAppDialogVisible(false)}
            style={styles.dialog}
          >
            <Dialog.Title style={{ textAlign: 'center', fontFamily: 'Montserrat_700Bold' }}>
              {t('settings.rateDialogTitle')}
            </Dialog.Title>
            <Dialog.Content>
              <Text style={{ textAlign: 'center', fontFamily: 'Montserrat_500Medium' }}>
                {t('settings.rateDialogLine1')}
              </Text>
              <Text
                style={{
                  textAlign: 'center',
                  marginTop: 6,
                  fontFamily: 'Montserrat_400Regular',
                  color: textMuted,
                }}
              >
                {t('settings.rateDialogLine2')}
              </Text>
            </Dialog.Content>
            <Dialog.Actions style={{ justifyContent: 'center' }}>
              <Button onPress={() => setRateAppDialogVisible(false)}>{t('common.cancel')}</Button>
              <Button
                onPress={() => {
                  Linking.openURL('https://github.com/brianali-codes/shiori');
                  setRateAppDialogVisible(false);
                }}
              >
                {t('settings.starOnGithub')}
              </Button>
            </Dialog.Actions>
          </Dialog>

          {applyingFontSize && (
            <View style={styles.loadingOverlay}>
              <Surface style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={paperTheme.colors.primary} />
                <Text style={[styles.loadingText, { fontSize: fontSizes.body }]}>
                  {t('settings.applyingFontSize')}
                </Text>
              </Surface>
            </View>
          )}
        </Portal>
      </ThemedView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  container: { flex: 1 },

  header: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 16 },
  headerTitle: {
    fontFamily: 'Montserrat_800ExtraBold',
    fontSize: FontSizes.h3 + 1,
    letterSpacing: 1.8,
    lineHeight: 24,
  },
  headerSubtitle: {
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: 9,
    letterSpacing: 2.2,
    marginTop: 2,
  },

  scrollContent: { paddingHorizontal: 16 },

  profileCard: { padding: 18, borderRadius: 22, borderWidth: 1, marginBottom: 22 },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 16 },
  profileText: { flex: 1 },
  profileName: { fontFamily: 'Montserrat_700Bold', fontSize: FontSizes.h4 },
  profileSub: { fontFamily: 'Montserrat_500Medium', fontSize: 12, marginTop: 2 },
  profileActionBtn: { height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  profileActionText: { fontFamily: 'Montserrat_700Bold', fontSize: 13 },

  groupLabel: {
    fontFamily: 'Montserrat_700Bold',
    fontSize: 10,
    letterSpacing: 1.5,
    marginLeft: 6,
    marginBottom: 8,
  },
  groupCard: { borderRadius: 20, borderWidth: 1, marginBottom: 20, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 14, gap: 12 },
  rowIconBox: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  rowTextCol: { flex: 1 },
  rowTitle: { fontFamily: 'Montserrat_600SemiBold', fontSize: 14 },
  rowSubtitle: { fontFamily: 'Montserrat_500Medium', fontSize: 11, marginTop: 2 },
  rowDivider: { height: 1, marginLeft: 64 },

  sheetOverlay: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.45)', justifyContent: 'flex-end' },
  sheetContent: { borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: 20, paddingTop: 12, borderTopWidth: 1 },
  sheetHandle: { width: 38, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 14 },
  sheetTitle: { fontFamily: 'Montserrat_700Bold', fontSize: FontSizes.h4, textAlign: 'center', marginBottom: 16 },
  sheetOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 10,
  },
  sheetOptionText: { fontFamily: 'Montserrat_600SemiBold', fontSize: 14 },
  sheetHint: { fontFamily: 'Montserrat_500Medium', fontSize: 11, textAlign: 'center', marginTop: 6 },

  dialog: { borderRadius: 20 },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 9999,
  },
  loadingContainer: { padding: 24, borderRadius: 18, alignItems: 'center', justifyContent: 'center', minWidth: 200 },
  loadingText: { marginTop: 14, fontFamily: 'Montserrat_600SemiBold', textAlign: 'center' },
});