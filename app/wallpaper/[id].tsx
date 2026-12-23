import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState, useRef } from 'react';
import {
  Image,
  StyleSheet,
  View,
  Dimensions,
  ActivityIndicator,
  Share as RNShare,
  Platform,
  Alert,
  ToastAndroid,
  TouchableOpacity,
  Modal,
  Animated,
} from 'react-native';
import { ThemedView, ThemedScrollView } from '@/components/ThemedComponents';
import { wallhavenAPI, WallpaperPreview } from '../services/wallhaven';
import { useFavorites } from '@/contexts/FavoritesContext';
import {
  Text,
  useTheme,
  Button,
  Portal,
  Dialog,
  ProgressBar,
} from 'react-native-paper';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import * as Haptics from 'expo-haptics';
import { BlurView } from 'expo-blur';
import { useThemeContext } from '../../contexts/ThemeContext';
import * as FileSystem from 'expo-file-system/legacy';
import * as IntentLauncher from 'expo-intent-launcher';
import * as MediaLibrary from 'expo-media-library';
import WebView from 'react-native-webview';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import {
  Heart,
  Share as ShareIcon,
  Category,
  Star1,
  Eye,
  DocumentUpload,
  ArrowLeft2,
  ArrowCircleDown2,
  Image as ImageIcon,
  Tag as TagIcon,
  Maximize4,
} from 'iconsax-react-nativejs';
import NetInfo from '@react-native-community/netinfo';

const { width, height } = Dimensions.get('window');

const SkeletonItem = ({ style, isLight }: { style: any; isLight: boolean }) => {
  const opacity = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.7, duration: 800, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.3, duration: 800, useNativeDriver: true }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity,
          backgroundColor: isLight ? 'rgba(0, 0, 0, 0.08)' : 'rgba(255, 255, 255, 0.1)',
        },
      ]}
    />
  );
};

export default function WallpaperScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;

  const paperTheme = useTheme();
  const { theme } = useThemeContext();
  const { isFavorite: checkFavorite, toggleFavorite: toggleFavoriteContext } = useFavorites();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const isLight = theme === 'light';
  const surfaceBg = isLight ? 'rgba(0, 0, 0, 0.035)' : 'rgba(255, 255, 255, 0.05)';
  const subtleBorder = isLight ? 'rgba(0, 0, 0, 0.08)' : 'rgba(255, 255, 255, 0.09)';
  const textMuted = isLight ? 'rgba(0, 0, 0, 0.52)' : 'rgba(255, 255, 255, 0.58)';
  const bottomBarClearance = 52 + Math.max(insets.bottom + 14, 22) + 32;

  const [wallpaper, setWallpaper] = useState<WallpaperPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloadSheetVisible, setDownloadSheetVisible] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [webViewVisible, setWebViewVisible] = useState(false);
  const [showFallbackDialog, setShowFallbackDialog] = useState(false);
  const [selectedResolution, setSelectedResolution] = useState('original');
  const [downloading, setDownloading] = useState(false);
  const [applyingLoading, setApplyingLoading] = useState(false);

  const [downloadProgress, setDownloadProgress] = useState(0);
  const [isDownloadingModalVisible, setIsDownloadingModalVisible] = useState(false);

  const downloadResumableRef = useRef<FileSystem.DownloadResumable | null>(null);

  const isFavorite = wallpaper ? checkFavorite(wallpaper.id) : false;

  useEffect(() => {
    let isMounted = true;

    const fetchWallpaperDetails = async () => {
      if (!id) {
        if (isMounted) setLoading(false);
        return;
      }

      try {
        setLoading(true);
        const data = await wallhavenAPI.getWallpaper(id);
        if (isMounted) {
          if (data) {
            setWallpaper(data);
          } else {
            console.warn(`No data returned for wallpaper ID: ${id}`);
          }
        }
      } catch (error) {
        console.error(`Failed to fetch wallpaper details for ID ${id}:`, error);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchWallpaperDetails();

    return () => {
      isMounted = false;
      if (downloadResumableRef.current) {
        downloadResumableRef.current.cancelAsync().catch(() => {});
        downloadResumableRef.current = null;
      }
    };
  }, [id]);

  const toggleFavorite = async () => {
    if (!wallpaper) return;
    const nowFavorite = await toggleFavoriteContext(wallpaper);
    if (Platform.OS === 'android') {
      ToastAndroid.show(
        nowFavorite ? t('wallpaper.savedToFavorites') : t('wallpaper.removedFromFavorites'),
        ToastAndroid.SHORT
      );
    }
  };

  const shareWallpaperLink = async () => {
    if (!wallpaper) return;
    try {
      if (Platform.OS !== 'web') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      }
      const url = wallpaper.short_url || wallpaper.url;
      await RNShare.share({
        message: t('wallpaper.shareMessage', { url }),
        url: wallpaper.url,
      });
    } catch (error) {
      console.error('Error sharing link:', error);
    }
  };

  const handleTagPress = (tagName: string) => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    router.push({
      pathname: '/(tabs)/explore',
      params: { q: tagName },
    });
  };

  const handleColorPress = (hex: string) => {
    const cleanHex = hex.replace('#', '').toLowerCase();
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    router.push({
      pathname: '/(tabs)/explore',
      params: { color: cleanHex },
    });
  };

  const getDownloadUrl = (quality: string): string => {
    if (!wallpaper) return '';
    switch (quality) {
      case 'original':
        return wallpaper.path || wallpaper.thumbs?.large || '';
      case 'large':
        return wallpaper.thumbs?.large || wallpaper.path || '';
      case 'small':
        return wallpaper.thumbs?.small || wallpaper.path || '';
      default:
        return wallpaper.path || '';
    }
  };

  const saveFileLocally = async (
    quality = 'original',
    onProgress?: (progress: number) => void
  ): Promise<string | null> => {
    if (!wallpaper) return null;
    const downloadUrl = getDownloadUrl(quality);

    if (!downloadUrl) {
      throw new Error('Image URL is missing or invalid');
    }

    let ext = 'jpg';
    if (wallpaper.file_type && wallpaper.file_type.includes('/')) {
      ext = wallpaper.file_type.split('/')[1];
    } else if (downloadUrl) {
      const match = downloadUrl.match(/\.(jpg|jpeg|png|webp)(\?.*)?$/i);
      if (match) ext = match[1].toLowerCase();
    }

    const cacheDir = FileSystem.cacheDirectory;
    if (!cacheDir) {
      throw new Error('Cache directory is unavailable');
    }

    const fileName = `shiori_${wallpaper.id}_${quality}.${ext}`;
    const cleanCacheDir = cacheDir.endsWith('/') ? cacheDir : `${cacheDir}/`;
    const tempUri = `${cleanCacheDir}${fileName}`;

    const existingFile = await FileSystem.getInfoAsync(tempUri);
    if (existingFile.exists && existingFile.size && existingFile.size > 0) {
      if (onProgress) onProgress(1);
      return tempUri;
    }

    downloadResumableRef.current = FileSystem.createDownloadResumable(
      downloadUrl,
      tempUri,
      {},
      (downloadProgressData) => {
        const progress =
          downloadProgressData.totalBytesWritten / downloadProgressData.totalBytesExpectedToWrite;
        if (onProgress) {
          onProgress(isNaN(progress) || progress < 0 ? 0 : progress);
        }
      }
    );

    const result = await downloadResumableRef.current.downloadAsync();
    downloadResumableRef.current = null;

    if (!result?.uri) return null;

    const fileInfo = await FileSystem.getInfoAsync(result.uri);
    if (!fileInfo.exists) {
      throw new Error('Downloaded file could not be verified in cache');
    }

    return result.uri;
  };

  const saveToGallery = async (fileUri: string) => {
    const permission = await MediaLibrary.requestPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(t('wallpaper.permissionTitle'), t('wallpaper.permissionBody'));
      throw new Error('Media library permission denied');
    }

    const asset = await MediaLibrary.createAssetAsync(fileUri);
    const album = await MediaLibrary.getAlbumAsync('Shiori');

    if (!album) {
      await MediaLibrary.createAlbumAsync('Shiori', asset, false);
    } else {
      await MediaLibrary.addAssetsToAlbumAsync([asset], album, false);
    }

    return asset;
  };

  const cancelDownload = async () => {
    if (downloadResumableRef.current) {
      try {
        await downloadResumableRef.current.cancelAsync();
      } catch {
        // Ignored cancellation error
      }
      downloadResumableRef.current = null;
    }
    setDownloading(false);
    setIsDownloadingModalVisible(false);
    setDownloadProgress(0);
    if (Platform.OS === 'android') {
      ToastAndroid.show(t('wallpaper.downloadCanceled'), ToastAndroid.SHORT);
    }
  };

  const downloadWallpaper = async (quality = 'original') => {
    if (!wallpaper || downloading) return;

    setSelectedResolution(quality);
    setDownloadSheetVisible(false);

    const downloadOnWifi = (await AsyncStorage.getItem('downloadOnWifi')) === 'true';

    if (downloadOnWifi) {
      const netInfo = await NetInfo.fetch();
      if (netInfo.type !== 'wifi') {
        if (Platform.OS === 'android') {
          ToastAndroid.show(t('wallpaper.wifiRequiredBody'), ToastAndroid.SHORT);
        } else {
          Alert.alert(t('wallpaper.wifiRequiredTitle'), t('wallpaper.wifiRequiredBody'));
        }
        return;
      }
    }

    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }

    setDownloading(true);
    setDownloadProgress(0);
    setIsDownloadingModalVisible(true);

    try {
      const localUri = await saveFileLocally(quality, (progress) => {
        setDownloadProgress(progress);
      });

      if (!localUri) throw new Error('Download failed - invalid URI');

      const savedAssetInfo = await saveToGallery(localUri);

      if (savedAssetInfo) {
        if (Platform.OS !== 'web') {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        }

        if (Platform.OS === 'android') {
          ToastAndroid.show(t('wallpaper.savedToGalleryAndroid'), ToastAndroid.SHORT);
        } else {
          Alert.alert(t('common.success'), t('wallpaper.savedToGalleryIOS'));
        }
      }
    } catch (error: any) {
      if (error?.message?.includes('canceled') || error?.message?.includes('cancelled')) {
        return;
      }
      console.error('Download error:', error);
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      }

      setDownloadError(error?.message || t('wallpaper.downloadFailedDefault'));
      setShowFallbackDialog(true);
    } finally {
      setDownloading(false);
      setIsDownloadingModalVisible(false);
    }
  };

  const applyWallpaper = async () => {
    if (!wallpaper || applyingLoading) return;
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    }

    setApplyingLoading(true);

    if (Platform.OS === 'android') {
      ToastAndroid.show(t('wallpaper.preparingWallpaper'), ToastAndroid.SHORT);
    }

    try {
      const localUri = await saveFileLocally('original');
      if (!localUri) throw new Error('Failed to prepare wallpaper image');

      if (Platform.OS === 'android') {
        const contentUri = await FileSystem.getContentUriAsync(localUri);
        await IntentLauncher.startActivityAsync('android.intent.action.ATTACH_DATA', {
          data: contentUri,
          type: 'image/*',
          flags: 1,
        });
      } else {
        Alert.alert(t('wallpaper.setWallpaperTitle'), t('wallpaper.setWallpaperIOS'));
      }
    } catch (error) {
      console.error('Apply wallpaper error:', error);
      if (Platform.OS === 'android') {
        ToastAndroid.show(t('wallpaper.applyFailedAndroid'), ToastAndroid.SHORT);
      } else {
        Alert.alert(t('common.error'), t('wallpaper.applyFailedIOS'));
      }
    } finally {
      setApplyingLoading(false);
    }
  };

  const previewImageSource = wallpaper
    ? wallpaper.path || wallpaper.thumbs?.large || wallpaper.thumbs?.original
    : null;

  return (
    <ThemedView style={styles.container}>
      <StatusBar style="light" translucent />

      <View style={[styles.topHeader, { top: Math.max(insets.top + 8, 40) }]}>
        <TouchableOpacity
          style={styles.circleIconButton}
          onPress={() => router.back()}
          activeOpacity={0.8}
        >
          <BlurView intensity={30} tint="dark" style={styles.circleBlur}>
            <ArrowLeft2 size={20} color="#FFFFFF" variant="Outline" />
          </BlurView>
        </TouchableOpacity>

        <View style={styles.topRightGroup}>
          <TouchableOpacity
            style={styles.circleIconButton}
            onPress={toggleFavorite}
            activeOpacity={0.8}
          >
            <BlurView intensity={30} tint="dark" style={styles.circleBlur}>
              <Heart
                size={20}
                color={isFavorite ? '#FF4D6D' : '#FFFFFF'}
                variant={isFavorite ? 'Bold' : 'Outline'}
              />
            </BlurView>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.circleIconButton}
            onPress={shareWallpaperLink}
            activeOpacity={0.8}
          >
            <BlurView intensity={30} tint="dark" style={styles.circleBlur}>
              <ShareIcon size={20} color="#FFFFFF" variant="Outline" />
            </BlurView>
          </TouchableOpacity>
        </View>
      </View>

      {loading ? (
        <View style={styles.container}>
          <SkeletonItem isLight={isLight} style={{ width, height: height * 0.56 }} />
          <View style={styles.contentContainer}>
            <SkeletonItem isLight={isLight} style={{ height: 150, borderRadius: 22, marginBottom: 20 }} />
            <SkeletonItem isLight={isLight} style={{ width: 110, height: 14, borderRadius: 6, marginBottom: 12 }} />
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 22 }}>
              {[1, 2, 3, 4, 5].map((i) => (
                <SkeletonItem isLight={isLight} key={i} style={{ flex: 1, height: 40, borderRadius: 12 }} />
              ))}
            </View>
            <SkeletonItem isLight={isLight} style={{ width: 70, height: 14, borderRadius: 6, marginBottom: 12 }} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {[84, 68, 96, 74, 88].map((w, i) => (
                <SkeletonItem isLight={isLight} key={i} style={{ width: w, height: 32, borderRadius: 16 }} />
              ))}
            </View>
          </View>
        </View>
      ) : wallpaper && previewImageSource ? (
        <>
          <ThemedScrollView
            style={styles.scrollView}
            contentContainerStyle={[
              styles.scrollContent,
              { paddingBottom: bottomBarClearance },
            ]}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.heroImageContainer}>
              <Image
                source={{ uri: previewImageSource }}
                style={styles.heroImage}
                resizeMode="cover"
              />
              <LinearGradient
                colors={['rgba(0,0,0,0.45)', 'transparent', paperTheme.colors.background]}
                locations={[0, 0.58, 1]}
                style={styles.heroGradient}
              />
            </View>

            <View style={styles.contentContainer}>
              <View style={[styles.specCard, { backgroundColor: surfaceBg, borderColor: subtleBorder }]}>
                <View style={styles.statsRow}>
                  <View style={styles.statBox}>
                    <Maximize4 size={18} color={paperTheme.colors.primary} variant="Outline" />
                    <Text style={[styles.statValue, { color: paperTheme.colors.onSurface }]}>
                      {wallpaper.resolution || 'N/A'}
                    </Text>
                    <Text style={[styles.statLabel, { color: textMuted }]}>
                      {t('wallpaper.resolution')}
                    </Text>
                  </View>

                  <View style={[styles.verticalDivider, { backgroundColor: subtleBorder }]} />

                  <View style={styles.statBox}>
                    <Category size={18} color={paperTheme.colors.primary} variant="Outline" />
                    <Text style={[styles.statValue, { color: paperTheme.colors.onSurface }]}>
                      {wallpaper.category || 'General'}
                    </Text>
                    <Text style={[styles.statLabel, { color: textMuted }]}>
                      {t('wallpaper.category')}
                    </Text>
                  </View>

                  <View style={[styles.verticalDivider, { backgroundColor: subtleBorder }]} />

                  <View style={styles.statBox}>
                    <Star1 size={18} color={paperTheme.colors.primary} variant="Outline" />
                    <Text style={[styles.statValue, { color: paperTheme.colors.onSurface }]}>
                      {wallpaper.purity ? wallpaper.purity.toUpperCase() : 'SFW'}
                    </Text>
                    <Text style={[styles.statLabel, { color: textMuted }]}>
                      {t('wallpaper.purity')}
                    </Text>
                  </View>
                </View>

                <View style={[styles.horizontalDivider, { backgroundColor: subtleBorder }]} />

                <View style={styles.statsRow}>
                  <View style={styles.statBox}>
                    <Eye size={16} color={textMuted} variant="Outline" />
                    <Text style={[styles.subStatValue, { color: paperTheme.colors.onSurface }]}>
                      {wallpaper.views ? wallpaper.views.toLocaleString() : '0'}
                    </Text>
                    <Text style={[styles.statLabel, { color: textMuted }]}>{t('wallpaper.views')}</Text>
                  </View>

                  <View style={styles.statBox}>
                    <Heart size={16} color={textMuted} variant="Outline" />
                    <Text style={[styles.subStatValue, { color: paperTheme.colors.onSurface }]}>
                      {wallpaper.favorites ? wallpaper.favorites.toLocaleString() : '0'}
                    </Text>
                    <Text style={[styles.statLabel, { color: textMuted }]}>
                      {t('wallpaper.favorites')}
                    </Text>
                  </View>

                  <View style={styles.statBox}>
                    <ImageIcon size={16} color={textMuted} variant="Outline" />
                    <Text style={[styles.subStatValue, { color: paperTheme.colors.onSurface }]}>
                      {wallpaper.file_size
                        ? `${(wallpaper.file_size / (1024 * 1024)).toFixed(1)} MB`
                        : 'N/A'}
                    </Text>
                    <Text style={[styles.statLabel, { color: textMuted }]}>{t('wallpaper.size')}</Text>
                  </View>

                  {wallpaper.uploader && (
                    <View style={styles.statBox}>
                      <DocumentUpload size={16} color={textMuted} variant="Outline" />
                      <Text
                        style={[styles.subStatValue, { color: paperTheme.colors.onSurface }]}
                        numberOfLines={1}
                      >
                        {wallpaper.uploader.username}
                      </Text>
                      <Text style={[styles.statLabel, { color: textMuted }]}>
                        {t('wallpaper.uploader')}
                      </Text>
                    </View>
                  )}
                </View>
              </View>

              {wallpaper.colors && wallpaper.colors.length > 0 && (
                <View style={styles.section}>
                  <Text style={[styles.sectionHeader, { color: textMuted }]}>
                    {t('wallpaper.colorPalette').toUpperCase()}
                  </Text>
                  <View style={styles.paletteRow}>
                    {wallpaper.colors.map((hex, index) => (
                      <TouchableOpacity
                        key={`${hex}-${index}`}
                        style={[styles.colorSwatch, { backgroundColor: hex, borderColor: subtleBorder }]}
                        onPress={() => handleColorPress(hex)}
                        activeOpacity={0.8}
                      >
                        <Text style={styles.colorHexText}>{hex}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              )}

              {wallpaper.tags && wallpaper.tags.length > 0 && (
                <View style={styles.section}>
                  <View style={styles.sectionHeaderRow}>
                    <TagIcon size={14} color={paperTheme.colors.primary} variant="Bold" />
                    <Text style={[styles.sectionHeader, { color: textMuted, marginBottom: 0 }]}>
                      {t('wallpaper.tags').toUpperCase()}
                    </Text>
                  </View>
                  <View style={styles.tagsFlexWrapper}>
                    {wallpaper.tags.map((tag) => (
                      <TouchableOpacity
                        key={tag.id}
                        onPress={() => handleTagPress(tag.name)}
                        activeOpacity={0.75}
                        style={[
                          styles.tagPill,
                          { backgroundColor: surfaceBg, borderColor: subtleBorder },
                        ]}
                      >
                        <Text style={[styles.tagPillText, { color: paperTheme.colors.onSurface }]}>
                          #{tag.name}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              )}

              {/* Guarantees tags scroll completely clear of the floating Download/Apply bar */}
              <View style={{ height: bottomBarClearance }} />
            </View>
          </ThemedScrollView>

          <View style={[styles.floatingActionRow, { bottom: Math.max(insets.bottom + 14, 22) }]}>
            <TouchableOpacity
              style={[
                styles.secondaryActionBtn,
                { backgroundColor: surfaceBg, borderColor: subtleBorder },
              ]}
              onPress={() => setDownloadSheetVisible(true)}
              disabled={downloading}
              activeOpacity={0.8}
            >
              {downloading ? (
                <ActivityIndicator size="small" color={paperTheme.colors.primary} />
              ) : (
                <ArrowCircleDown2 size={20} color={paperTheme.colors.onSurface} variant="Outline" />
              )}
              <Text style={[styles.secondaryBtnLabel, { color: paperTheme.colors.onSurface }]}>
                {t('wallpaper.download')}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.primaryActionBtn, { backgroundColor: paperTheme.colors.primary }]}
              onPress={applyWallpaper}
              disabled={applyingLoading}
              activeOpacity={0.85}
            >
              {applyingLoading ? (
                <ActivityIndicator size="small" color={paperTheme.colors.onPrimary} />
              ) : (
                <ImageIcon size={20} color={paperTheme.colors.onPrimary} variant="Bold" />
              )}
              <Text style={[styles.primaryBtnLabel, { color: paperTheme.colors.onPrimary }]}>
                {t('wallpaper.applyWallpaper')}
              </Text>
            </TouchableOpacity>
          </View>

          <Modal
            visible={downloadSheetVisible}
            transparent={true}
            animationType="slide"
            onRequestClose={() => setDownloadSheetVisible(false)}
          >
            <TouchableOpacity
              style={styles.sheetOverlay}
              activeOpacity={1}
              onPress={() => setDownloadSheetVisible(false)}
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
                  {t('wallpaper.selectResolution')}
                </Text>

                <TouchableOpacity
                  style={[
                    styles.resolutionOption,
                    { backgroundColor: surfaceBg, borderColor: subtleBorder },
                  ]}
                  onPress={() => downloadWallpaper('original')}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.resolutionOptionTitle, { color: paperTheme.colors.onSurface }]}>
                    {t('wallpaper.original', {
                      res: wallpaper.resolution || t('wallpaper.highQuality'),
                    })}
                  </Text>
                  <ArrowCircleDown2 size={18} color={paperTheme.colors.primary} variant="Outline" />
                </TouchableOpacity>

                {wallpaper.thumbs?.large && (
                  <TouchableOpacity
                    style={[
                      styles.resolutionOption,
                      { backgroundColor: surfaceBg, borderColor: subtleBorder },
                    ]}
                    onPress={() => downloadWallpaper('large')}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.resolutionOptionTitle, { color: paperTheme.colors.onSurface }]}>
                      {t('wallpaper.largePreview')}
                    </Text>
                    <ArrowCircleDown2 size={18} color={textMuted} variant="Outline" />
                  </TouchableOpacity>
                )}

                {wallpaper.thumbs?.small && (
                  <TouchableOpacity
                    style={[
                      styles.resolutionOption,
                      { backgroundColor: surfaceBg, borderColor: subtleBorder },
                    ]}
                    onPress={() => downloadWallpaper('small')}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.resolutionOptionTitle, { color: paperTheme.colors.onSurface }]}>
                      {t('wallpaper.smallThumbnail')}
                    </Text>
                    <ArrowCircleDown2 size={18} color={textMuted} variant="Outline" />
                  </TouchableOpacity>
                )}
              </View>
            </TouchableOpacity>
          </Modal>

          <Portal>
            <Dialog
              visible={isDownloadingModalVisible}
              onDismiss={cancelDownload}
              dismissable={true}
              style={styles.dialogContainer}
            >
              <Dialog.Title style={{ fontFamily: 'Montserrat_700Bold' }}>
                {t('wallpaper.downloadingTitle')}
              </Dialog.Title>
              <Dialog.Content>
                <Text style={{ fontFamily: 'Montserrat_500Medium', marginBottom: 12 }}>
                  {t('wallpaper.percentCompleted', { percent: Math.round(downloadProgress * 100) })}
                </Text>
                <ProgressBar
                  progress={downloadProgress}
                  color={paperTheme.colors.primary}
                  style={{ height: 8, borderRadius: 4 }}
                />
              </Dialog.Content>
              <Dialog.Actions>
                <Button onPress={cancelDownload}>{t('common.cancel')}</Button>
              </Dialog.Actions>
            </Dialog>

            <Dialog visible={showFallbackDialog} onDismiss={() => setShowFallbackDialog(false)}>
              <Dialog.Title style={{ fontFamily: 'Montserrat_700Bold' }}>
                {t('wallpaper.downloadIssue')}
              </Dialog.Title>
              <Dialog.Content>
                <Text style={{ fontFamily: 'Montserrat_400Regular' }}>
                  {downloadError || t('wallpaper.downloadFailedDefault')}
                </Text>
              </Dialog.Content>
              <Dialog.Actions>
                <Button onPress={() => setShowFallbackDialog(false)}>{t('common.cancel')}</Button>
                <Button
                  onPress={() => {
                    setShowFallbackDialog(false);
                    setWebViewVisible(true);
                  }}
                >
                  {t('wallpaper.manualOption')}
                </Button>
              </Dialog.Actions>
            </Dialog>

            <Dialog
              visible={webViewVisible}
              onDismiss={() => setWebViewVisible(false)}
              style={styles.fullWebViewDialog}
            >
              <Dialog.Title style={{ fontFamily: 'Montserrat_700Bold' }}>
                {t('wallpaper.longPressToSave')}
              </Dialog.Title>
              <Dialog.Content style={{ height: height * 0.55 }}>
                <WebView source={{ uri: getDownloadUrl(selectedResolution) }} />
              </Dialog.Content>
              <Dialog.Actions>
                <Button onPress={() => setWebViewVisible(false)}>{t('common.close')}</Button>
              </Dialog.Actions>
            </Dialog>
          </Portal>
        </>
      ) : (
        <View style={styles.centerContainer}>
          <Text style={[styles.notFoundText, { color: paperTheme.colors.onSurface }]}>
            {t('wallpaper.notFound')}
          </Text>
          <Button
            mode="contained"
            onPress={() => router.back()}
            style={{ marginTop: 16, borderRadius: 14 }}
          >
            {t('wallpaper.goBack')}
          </Button>
        </View>
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollView: { flex: 1 },
  scrollContent: { paddingBottom: 120 },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  notFoundText: { fontFamily: 'Montserrat_700Bold', fontSize: 16 },

  topHeader: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  topRightGroup: { flexDirection: 'row', gap: 10 },
  circleIconButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  circleBlur: { width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center' },

  heroImageContainer: { width, height: height * 0.56, position: 'relative' },
  heroImage: { width: '100%', height: '100%' },
  heroGradient: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },

  contentContainer: { paddingHorizontal: 16, marginTop: -28 },
  specCard: { padding: 18, borderRadius: 22, borderWidth: 1, marginBottom: 22 },
  statsRow: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' },
  statBox: { alignItems: 'center', flex: 1, gap: 2 },
  statValue: { fontFamily: 'Montserrat_700Bold', fontSize: 13, marginTop: 4, textTransform: 'capitalize' },
  subStatValue: { fontFamily: 'Montserrat_600SemiBold', fontSize: 12, marginTop: 2 },
  statLabel: { fontFamily: 'Montserrat_500Medium', fontSize: 10 },
  verticalDivider: { width: 1, height: 28 },
  horizontalDivider: { height: 1, marginVertical: 14 },

  section: { marginBottom: 22 },
  sectionHeader: {
    fontFamily: 'Montserrat_700Bold',
    fontSize: 10,
    letterSpacing: 1.4,
    marginBottom: 12,
  },
  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 },
  paletteRow: { flexDirection: 'row', gap: 8 },
  colorSwatch: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  colorHexText: {
    color: '#FFFFFF',
    fontFamily: 'Montserrat_700Bold',
    fontSize: 9,
    backgroundColor: 'rgba(0,0,0,0.4)',
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: 4,
  },
  tagsFlexWrapper: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tagPill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, borderWidth: 1 },
  tagPillText: { fontFamily: 'Montserrat_600SemiBold', fontSize: 12 },

  floatingActionRow: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    gap: 12,
    zIndex: 10,
  },
  secondaryActionBtn: {
    flex: 1,
    height: 52,
    borderRadius: 26,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryActionBtn: {
    flex: 1.25,
    height: 52,
    borderRadius: 26,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    elevation: 4,
  },
  secondaryBtnLabel: { fontFamily: 'Montserrat_600SemiBold', fontSize: 13 },
  primaryBtnLabel: { fontFamily: 'Montserrat_700Bold', fontSize: 13 },

  sheetOverlay: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.45)', justifyContent: 'flex-end' },
  sheetContent: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
    gap: 10,
  },
  sheetHandle: { width: 38, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 8 },
  sheetTitle: { fontFamily: 'Montserrat_700Bold', fontSize: 16, textAlign: 'center', marginBottom: 8 },
  resolutionOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 15,
    borderRadius: 16,
    borderWidth: 1,
  },
  resolutionOptionTitle: { fontFamily: 'Montserrat_600SemiBold', fontSize: 14 },

  dialogContainer: { borderRadius: 20 },
  fullWebViewDialog: { maxHeight: height * 0.8 },
});