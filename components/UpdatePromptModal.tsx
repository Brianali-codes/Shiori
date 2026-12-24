import React, { useEffect, useState } from 'react';
import {
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useTheme } from 'react-native-paper';
import { CloseCircle, DocumentDownload, Flash } from 'iconsax-react-nativejs';
import { useThemeContext } from '@/contexts/ThemeContext';
import {
  checkForAppUpdate,
  skipUpdateVersion,
  type AppUpdateInfo,
} from '@/src/utils/updateChecker';

interface UpdatePromptModalProps {
  /** Pass false during onboarding or while AnimatedSplash is still running */
  enabled?: boolean;
}

export function UpdatePromptModal({ enabled = true }: UpdatePromptModalProps) {
  const theme = useTheme();
  const { isDark, isAmoled } = useThemeContext();
  const [update, setUpdate] = useState<AppUpdateInfo | null>(null);

  const darkMode = isDark || isAmoled;
  const accent = theme.colors.primary;
  const sheetBg = isAmoled ? '#0D0D0D' : darkMode ? '#161B22' : '#FFFFFF';
  const textPrimary = darkMode ? '#FFFFFF' : '#111827';
  const textMuted = darkMode ? '#9CA3AF' : '#6B7280';
  const surfaceBg = darkMode ? 'rgba(255,255,255,0.04)' : '#F3F4F6';
  const borderCol = darkMode ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.08)';

  useEffect(() => {
    if (!enabled) return;

    let mounted = true;
    checkForAppUpdate().then((info) => {
      if (mounted && info) {
        setUpdate(info);
      }
    });

    return () => {
      mounted = false;
    };
  }, [enabled]);

  if (!update) return null;

  const handleUpdateNow = async () => {
    try {
      await Linking.openURL(update.downloadUrl);
    } catch {
      // Ignore invalid URL errors
    }
  };

  const handleDismiss = () => {
    if (update.forceUpdate) return;
    setUpdate(null);
  };

  const handleSkipVersion = async () => {
    if (update.forceUpdate) return;
    await skipUpdateVersion(update.latestVersion);
    setUpdate(null);
  };

  return (
    <Modal
      visible
      transparent
      animationType="slide"
      onRequestClose={handleDismiss}
    >
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={handleDismiss}
          disabled={update.forceUpdate}
        />

        <View
          style={[
            styles.sheet,
            { backgroundColor: sheetBg, borderColor: borderCol },
          ]}
        >
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.titleCluster}>
              <View style={[styles.iconBox, { backgroundColor: `${accent}20` }]}>
                <Flash size={20} color={accent} variant="Bold" />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.title, { color: textPrimary }]}>
                  Update Available
                </Text>
                <Text style={[styles.subtitle, { color: textMuted }]}>
                  v{update.currentVersion} → v{update.latestVersion}
                  {update.releaseDate ? ` · ${update.releaseDate}` : ''}
                </Text>
              </View>
            </View>

            {!update.forceUpdate && (
              <Pressable
                onPress={handleDismiss}
                hitSlop={10}
                accessibilityLabel="Close update prompt"
              >
                <CloseCircle size={26} color={textMuted} variant="Bulk" />
              </Pressable>
            )}
          </View>

          {/* Changelog */}
          <View
            style={[
              styles.changelogWrap,
              { backgroundColor: surfaceBg, borderColor: borderCol },
            ]}
          >
            <Text style={[styles.eyebrow, { color: textMuted }]}>
              WHAT&apos;S NEW IN V{update.latestVersion}
            </Text>
            <ScrollView
              style={styles.changelogScroll}
              contentContainerStyle={styles.changelogList}
              showsVerticalScrollIndicator={false}
            >
              {update.changelog.map((line, idx) => (
                <View
                  key={`${idx}-${line.slice(0, 12)}`}
                  style={styles.bulletRow}
                >
                  <View
                    style={[styles.bulletDot, { backgroundColor: accent }]}
                  />
                  <Text style={[styles.bulletText, { color: textPrimary }]}>
                    {line}
                  </Text>
                </View>
              ))}
            </ScrollView>
          </View>

          {/* Actions */}
          <View style={styles.actions}>
            <Pressable
              onPress={handleUpdateNow}
              style={({ pressed }) => [
                styles.primaryBtn,
                { backgroundColor: accent },
                pressed && { opacity: 0.9, transform: [{ scale: 0.98 }] },
              ]}
            >
              <DocumentDownload size={19} color="#FFFFFF" variant="Bold" />
              <Text style={styles.primaryBtnText}>
                Update to v{update.latestVersion}
              </Text>
            </Pressable>

            {!update.forceUpdate && (
              <View style={styles.secondaryRow}>
                <Pressable onPress={handleDismiss} style={styles.textBtn}>
                  <Text style={[styles.laterText, { color: textMuted }]}>
                    Later
                  </Text>
                </Pressable>
                <Pressable onPress={handleSkipVersion} style={styles.textBtn}>
                  <Text style={[styles.skipText, { color: textMuted }]}>
                    Skip v{update.latestVersion}
                  </Text>
                </Pressable>
              </View>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.68)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  sheet: {
    width: '100%',
    maxWidth: 480,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 22,
    paddingBottom: 28,
    gap: 16,
    borderWidth: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  titleCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: 'Montserrat_700Bold',
    fontSize: 18,
  },
  subtitle: {
    fontFamily: 'Montserrat_500Medium',
    fontSize: 12.5,
  },
  changelogWrap: {
    gap: 10,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
  },
  eyebrow: {
    fontFamily: 'Montserrat_700Bold',
    fontSize: 10.5,
    letterSpacing: 1.1,
  },
  changelogScroll: {
    maxHeight: 200,
  },
  changelogList: {
    gap: 9,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  bulletDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 7,
  },
  bulletText: {
    flex: 1,
    fontFamily: 'Montserrat_400Regular',
    fontSize: 13.5,
    lineHeight: 19,
  },
  actions: {
    gap: 10,
  },
  primaryBtn: {
    height: 50,
    borderRadius: 99,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: {
    fontFamily: 'Montserrat_700Bold',
    fontSize: 14.5,
    color: '#FFFFFF',
  },
  secondaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
  },
  textBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  laterText: {
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: 13,
  },
  skipText: {
    fontFamily: 'Montserrat_500Medium',
    fontSize: 12.5,
    opacity: 0.75,
  },
});