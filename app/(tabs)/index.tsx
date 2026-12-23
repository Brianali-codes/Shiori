import React, { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import {
  StyleSheet,
  ScrollView,
  View,
  Image,
  TouchableOpacity,
  RefreshControl,
  Animated,
  Modal,
} from 'react-native';
import {
  SunFog,
  Heart,
  Eye,
  ArrowRight2,
  SearchNormal1,
  TickCircle,
} from 'iconsax-react-nativejs';
import { Text, useTheme as usePaperTheme } from 'react-native-paper';
import { useThemeContext } from '@/contexts/ThemeContext';
import { useFavorites } from '@/contexts/FavoritesContext';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ThemedView } from '@/components/ThemedComponents';
import { MasonryGrid, MasonrySkeleton } from '@/components/MasonryGrid';
import { wallhavenAPI, WallpaperPreview } from '../services/wallhaven';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { FontSizes } from '@/constants/FontSizes';
import { useTranslation } from 'react-i18next';

const HERO_HEIGHT = 360;
const SEED_CHARS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

type FeedTab = 'trending' | 'fresh' | 'top';

type TabFeedState = {
  items: WallpaperPreview[];
  page: number;
  hasMore: boolean;
  loaded: boolean;
  loading: boolean;
};

type CollectionItem = {
  id: string;
  label: string;
  categories: string;
  query?: string;
  image: string;
};

const COLLECTION_ITEMS: CollectionItem[] = [
  {
    id: 'all',
    label: 'All Backdrops',
    categories: '111',
    image: 'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?w=300&auto=format&fit=crop&q=70',
  },
  {
    id: 'minimal',
    label: 'Minimal & Art',
    categories: '100',
    query: 'minimalism',
    image: 'https://images.unsplash.com/photo-1541701494587-cb58502866ab?w=300&auto=format&fit=crop&q=70',
  },
  {
    id: 'anime',
    label: 'Anime & Manga',
    categories: '010',
    image: 'https://images.unsplash.com/photo-1578632767115-351597cf2477?w=300&auto=format&fit=crop&q=70',
  },
  {
    id: 'cyberpunk',
    label: 'Cyberpunk',
    categories: '111',
    query: 'cyberpunk neon',
    image: 'https://images.unsplash.com/photo-1519608487953-e999c86e7455?w=300&auto=format&fit=crop&q=70',
  },
  {
    id: 'nature',
    label: 'Nature',
    categories: '100',
    query: 'nature landscape',
    image: 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=300&auto=format&fit=crop&q=70',
  },
  {
    id: 'dark',
    label: 'Dark & AMOLED',
    categories: '111',
    query: 'dark abstract',
    image: 'https://images.unsplash.com/photo-1550684848-fac1c5b4e853?w=300&auto=format&fit=crop&q=70',
  },
  {
    id: 'scifi',
    label: 'Sci-Fi & Space',
    categories: '111',
    query: 'space sci-fi',
    image: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=300&auto=format&fit=crop&q=70',
  },
  {
    id: 'people',
    label: 'Urban & People',
    categories: '001',
    image: 'https://images.unsplash.com/photo-1511556532299-8f662fc26c06?w=300&auto=format&fit=crop&q=70',
  },
];

const TAB_QUERY_PARAMS: Record<FeedTab, Record<string, any>> = {
  trending: { sorting: 'toplist', topRange: '1M', order: 'desc' },
  fresh: { sorting: 'date_added', order: 'desc' },
  top: { sorting: 'favorites', order: 'desc' },
};

const createEmptyFeeds = (): Record<FeedTab, TabFeedState> => ({
  trending: { items: [], page: 1, hasMore: true, loaded: false, loading: false },
  fresh: { items: [], page: 1, hasMore: true, loaded: false, loading: false },
  top: { items: [], page: 1, hasMore: true, loaded: false, loading: false },
});

const formatCompactNumber = (num?: number) => {
  if (!num) return '0';
  if (num >= 1000) return `${(num / 1000).toFixed(1)}k`;
  return String(num);
};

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

export default function HomeScreen() {
  const { t } = useTranslation();
  const paperTheme = usePaperTheme();
  const { theme, setTheme } = useThemeContext();
  const { isFavorite, toggleFavorite } = useFavorites();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const isLight = theme === 'light';
  const surfaceBg = isLight ? 'rgba(0, 0, 0, 0.035)' : 'rgba(255, 255, 255, 0.05)';
  const subtleBorder = isLight ? 'rgba(0, 0, 0, 0.07)' : 'rgba(255, 255, 255, 0.08)';
  const textMuted = isLight ? 'rgba(0, 0, 0, 0.5)' : 'rgba(255, 255, 255, 0.55)';
  const iconColor = isLight ? paperTheme.colors.onSurface : '#FFFFFF';

  const scrollBottomPadding = 56 + Math.max(insets.bottom + 8, 18) + 24;

  const [heroWallpaper, setHeroWallpaper] = useState<WallpaperPreview | null>(null);
  const [tabFeeds, setTabFeeds] = useState<Record<FeedTab, TabFeedState>>(createEmptyFeeds);
  const [activeTab, setActiveTab] = useState<FeedTab>('trending');
  const [initialLoading, setInitialLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [themeModalVisible, setThemeModalVisible] = useState(false);

  const collectionEpochRef = useRef(0);

  const activeCollection = useMemo(
    () => COLLECTION_ITEMS.find((c) => c.id === selectedCategory) || COLLECTION_ITEMS[0],
    [selectedCategory]
  );

  const fetchWithFallback = useCallback(
    async (
      primaryParams: any,
      fallbackParamsList: any[],
      minResults = 10
    ): Promise<WallpaperPreview[]> => {
      let collected: WallpaperPreview[] = [];

      try {
        const primaryRes = await wallhavenAPI.search({ ...primaryParams, purity: '100' });
        if (primaryRes?.data?.length) {
          collected = deduplicateWallpapers(primaryRes.data);
          if (collected.length >= minResults) {
            return collected;
          }
        }
      } catch (e) {
        console.warn('Primary fetch failed, attempting fallbacks...', e);
      }

      for (const fallbackParams of fallbackParamsList) {
        try {
          const fallbackRes = await wallhavenAPI.search({ ...fallbackParams, purity: '100' });
          if (fallbackRes?.data?.length) {
            collected = deduplicateWallpapers([...collected, ...fallbackRes.data]);
            if (collected.length >= minResults) {
              return collected;
            }
          }
        } catch (err) {
          console.warn('Fallback fetch failed:', fallbackParams, err);
        }
      }

      return collected;
    },
    []
  );

  const fetchTabPage = useCallback(
    async (tab: FeedTab, collection: CollectionItem, epoch: number, setAsHero = false) => {
      setTabFeeds((prev) => ({
        ...prev,
        [tab]: { ...prev[tab], loading: true },
      }));

      try {
        const baseFilter: Record<string, any> = {
          categories: collection.categories,
          ...(collection.query ? { q: collection.query } : {}),
        };

        const data = await fetchWithFallback(
          { ...baseFilter, ...TAB_QUERY_PARAMS[tab], page: 1 },
          [
            { ...baseFilter, sorting: 'toplist', topRange: '1y', page: 1 },
            { ...baseFilter, sorting: 'views', order: 'desc', page: 1 },
            { ...baseFilter, sorting: 'toplist', ratios: 'portrait,1x1', page: 1 },
          ],
          12
        );

        if (collectionEpochRef.current !== epoch) return;

        const unique = deduplicateWallpapers(data);
        if (setAsHero && unique.length > 0) {
          setHeroWallpaper(unique[0]);
        }

        const gridItems = setAsHero && unique.length > 1 ? unique.slice(1) : unique;

        setTabFeeds((prev) => ({
          ...prev,
          [tab]: {
            items: gridItems,
            page: 2,
            hasMore: unique.length > 0,
            loaded: true,
            loading: false,
          },
        }));
      } catch (error) {
        console.error(`Error loading ${tab} wallpapers:`, error);
        if (collectionEpochRef.current !== epoch) return;
        setTabFeeds((prev) => ({
          ...prev,
          [tab]: { ...prev[tab], loaded: true, loading: false },
        }));
      } finally {
        if (collectionEpochRef.current === epoch) {
          setInitialLoading(false);
          setRefreshing(false);
        }
      }
    },
    [fetchWithFallback]
  );

  useEffect(() => {
    const epoch = ++collectionEpochRef.current;
    setInitialLoading(true);
    setHeroWallpaper(null);
    setTabFeeds(createEmptyFeeds());
    fetchTabPage(activeTab, activeCollection, epoch, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCollection]);

  useEffect(() => {
    const feed = tabFeeds[activeTab];
    if (!initialLoading && !feed.loaded && !feed.loading) {
      fetchTabPage(activeTab, activeCollection, collectionEpochRef.current, false);
    }
  }, [activeTab, tabFeeds, initialLoading, activeCollection, fetchTabPage]);

  const currentFeed = tabFeeds[activeTab];

  const loadMoreWallpapers = async () => {
    if (loadingMore || currentFeed.loading || !currentFeed.hasMore) return;

    const targetTab = activeTab;
    const nextPage = currentFeed.page;
    const epoch = collectionEpochRef.current;

    try {
      setLoadingMore(true);
      const baseFilter: Record<string, any> = {
        categories: activeCollection.categories,
        ...(activeCollection.query ? { q: activeCollection.query } : {}),
      };

      const data = await fetchWithFallback(
        { ...baseFilter, ...TAB_QUERY_PARAMS[targetTab], page: nextPage },
        [{ ...baseFilter, sorting: 'random', seed: generateSeed(), page: nextPage }],
        6
      );

      if (collectionEpochRef.current !== epoch) return;

      setTabFeeds((prev) => {
        const existing = prev[targetTab].items;
        const merged = deduplicateWallpapers([...existing, ...data]);
        const addedCount = merged.length - existing.length;

        return {
          ...prev,
          [targetTab]: {
            ...prev[targetTab],
            items: merged,
            page: nextPage + 1,
            hasMore: addedCount > 0,
          },
        };
      });
    } catch (error) {
      console.error('Error loading more wallpapers:', error);
    } finally {
      setLoadingMore(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    wallhavenAPI.clearCache();
    const epoch = ++collectionEpochRef.current;
    setTabFeeds(createEmptyFeeds());
    await fetchTabPage(activeTab, activeCollection, epoch, true);
  };

  const navigateToWallpaper = useCallback(
    (id: string) => router.push(`/wallpaper/${id}`),
    [router]
  );

  const renderFavoriteAction = useCallback(
    (item: WallpaperPreview) => {
      const saved = isFavorite(item.id);
      return (
        <TouchableOpacity
          style={styles.cardFavBtn}
          onPress={(e) => {
            e.stopPropagation();
            toggleFavorite(item);
          }}
          activeOpacity={0.8}
        >
          <BlurView intensity={28} tint="dark" style={styles.cardFavBlur}>
            <Heart
              size={16}
              color={saved ? '#FF4D6D' : '#FFFFFF'}
              variant={saved ? 'Bold' : 'Outline'}
            />
          </BlurView>
        </TouchableOpacity>
      );
    },
    [isFavorite, toggleFavorite]
  );

  if (initialLoading && !refreshing) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ThemedView style={styles.container}>
          <StatusBar style={isLight ? 'dark' : 'light'} />
          <Stack.Screen options={{ headerShown: false }} />

          <View style={styles.header}>
            <View>
              <SkeletonItem isLight={isLight} style={{ width: 112, height: 24, borderRadius: 6 }} />
              <SkeletonItem isLight={isLight} style={{ width: 74, height: 10, borderRadius: 4, marginTop: 6 }} />
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <SkeletonItem isLight={isLight} style={{ width: 42, height: 42, borderRadius: 21 }} />
              <SkeletonItem isLight={isLight} style={{ width: 42, height: 42, borderRadius: 21 }} />
            </View>
          </View>

          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={{ paddingBottom: scrollBottomPadding }}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.heroSection}>
              <SkeletonItem isLight={isLight} style={{ width: '100%', height: HERO_HEIGHT, borderRadius: 24 }} />
            </View>

            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <SkeletonItem isLight={isLight} style={{ width: 150, height: 18, borderRadius: 6 }} />
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.collectionsScroll}
              >
                {[1, 2, 3, 4].map((i) => (
                  <SkeletonItem isLight={isLight} key={i} style={{ width: 126, height: 76, borderRadius: 16 }} />
                ))}
              </ScrollView>
            </View>

            <View style={styles.feedHeader}>
              <View style={[styles.tabBar, { paddingBottom: 10 }]}>
                <SkeletonItem isLight={isLight} style={{ width: 74, height: 18, borderRadius: 6 }} />
                <SkeletonItem isLight={isLight} style={{ width: 52, height: 18, borderRadius: 6 }} />
                <SkeletonItem isLight={isLight} style={{ width: 82, height: 18, borderRadius: 6 }} />
              </View>
            </View>

            <MasonrySkeleton isLight={isLight} count={6} />
          </ScrollView>
        </ThemedView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ThemedView style={styles.container}>
        <StatusBar style={isLight ? 'dark' : 'light'} />
        <Stack.Screen options={{ headerShown: false }} />

        <View style={styles.header}>
          <View>
            <Text style={[styles.brandTitle, { color: paperTheme.colors.onSurface }]}>SHIORI</Text>
            <Text style={[styles.brandSubtitle, { color: textMuted }]}>WALLPAPERS</Text>
          </View>

          <View style={styles.headerActions}>
            <TouchableOpacity
              style={[styles.iconButton, { backgroundColor: surfaceBg, borderColor: subtleBorder }]}
              onPress={() => router.push('/explore')}
              activeOpacity={0.7}
            >
              <SearchNormal1 size={18} color={iconColor} variant="Outline" />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.iconButton, { backgroundColor: surfaceBg, borderColor: subtleBorder }]}
              onPress={() => setThemeModalVisible(true)}
              activeOpacity={0.7}
            >
              <SunFog size={18} color={iconColor} variant="Outline" />
            </TouchableOpacity>
          </View>
        </View>

        <Modal
          visible={themeModalVisible}
          transparent={true}
          animationType="slide"
          onRequestClose={() => setThemeModalVisible(false)}
        >
          <TouchableOpacity
            style={styles.modalOverlay}
            activeOpacity={1}
            onPress={() => setThemeModalVisible(false)}
          >
            <View
              style={[
                styles.sheetContent,
                {
                  backgroundColor: paperTheme.colors.elevation.level3,
                  borderColor: subtleBorder,
                  paddingBottom: Math.max(insets.bottom + 16, 24),
                },
              ]}
              onStartShouldSetResponder={() => true}
            >
              <View style={[styles.sheetHandle, { backgroundColor: subtleBorder }]} />
              <Text style={[styles.sheetTitle, { color: paperTheme.colors.onSurface }]}>
                {t('home.chooseTheme')}
              </Text>

              <View style={styles.themeRow}>
                {[
                  { id: 'light', label: t('home.themes.light'), bg: '#FFFFFF', dot: '#0a7ea4' },
                  { id: 'dark', label: t('home.themes.dark'), bg: '#1E1F22', dot: '#81D4FA' },
                  { id: 'amoled', label: t('home.themes.amoled'), bg: '#000000', dot: '#81D4FA' },
                ].map((item) => {
                  const isSelected = theme === item.id;
                  return (
                    <TouchableOpacity
                      key={item.id}
                      style={[
                        styles.themeCard,
                        {
                          backgroundColor: isSelected ? paperTheme.colors.primaryContainer : surfaceBg,
                          borderColor: isSelected ? paperTheme.colors.primary : subtleBorder,
                        },
                      ]}
                      onPress={() => {
                        setTheme(item.id as 'dark' | 'light' | 'amoled');
                        setThemeModalVisible(false);
                      }}
                      activeOpacity={0.8}
                    >
                      <View
                        style={[
                          styles.themePreview,
                          { backgroundColor: item.bg, borderColor: subtleBorder },
                        ]}
                      >
                        <View style={[styles.themeDot, { backgroundColor: item.dot }]} />
                      </View>
                      <Text
                        style={[
                          styles.themeLabel,
                          {
                            color: isSelected
                              ? paperTheme.colors.onPrimaryContainer
                              : paperTheme.colors.onSurface,
                          },
                        ]}
                      >
                        {item.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </TouchableOpacity>
        </Modal>

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={{ paddingBottom: scrollBottomPadding }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[paperTheme.colors.primary]}
              tintColor={paperTheme.colors.primary}
            />
          }
        >
          {heroWallpaper && (
            <View style={styles.heroSection}>
              <TouchableOpacity
                style={[styles.heroCard, { borderColor: subtleBorder }]}
                onPress={() => navigateToWallpaper(heroWallpaper.id)}
                activeOpacity={0.92}
              >
                <Image
                  source={{ uri: heroWallpaper.path || heroWallpaper.thumbs.large }}
                  style={styles.heroImage}
                />

                <View style={styles.heroTopRow}>
                  <View style={styles.heroStatsPill}>
                    <Eye size={12} color="#FFFFFF" variant="Bold" />
                    <Text style={styles.heroStatsText}>
                      {formatCompactNumber(heroWallpaper.views)}
                    </Text>
                    <View style={styles.statsDivider} />
                    <Heart size={12} color="#FF6B81" variant="Bold" />
                    <Text style={styles.heroStatsText}>
                      {formatCompactNumber(heroWallpaper.favorites)}
                    </Text>
                  </View>
                </View>

                <LinearGradient
                  colors={['transparent', 'rgba(0,0,0,0.3)', 'rgba(0,0,0,0.88)']}
                  locations={[0.35, 0.68, 1]}
                  style={styles.heroGradient}
                >
                  <View style={styles.heroFooterRow}>
                    <View style={styles.heroInfo}>
                      <Text style={styles.heroBadge}>DAILY SPOTLIGHT</Text>
                      <Text style={styles.heroTitle}>{activeCollection.label}</Text>
                      <View style={styles.heroMeta}>
                        <Text style={styles.heroMetaText}>{heroWallpaper.resolution}</Text>
                        <View style={styles.dotSeparator} />
                        <Text style={styles.heroMetaText}>
                          {heroWallpaper.category.toUpperCase()}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.heroCtaCircle}>
                      <ArrowRight2 size={18} color="#FFFFFF" variant="Outline" />
                    </View>
                  </View>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          )}

          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: paperTheme.colors.onSurface }]}>
                Browse Collections
              </Text>
              <Text style={[styles.sectionCount, { color: textMuted }]}>
                {COLLECTION_ITEMS.length} themes
              </Text>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.collectionsScroll}
            >
              {COLLECTION_ITEMS.map((item) => {
                const isSelected = selectedCategory === item.id;
                return (
                  <TouchableOpacity
                    key={item.id}
                    onPress={() => setSelectedCategory(item.id)}
                    activeOpacity={0.85}
                    style={[
                      styles.collectionCard,
                      {
                        borderColor: isSelected ? paperTheme.colors.primary : subtleBorder,
                        borderWidth: isSelected ? 2 : 1,
                      },
                    ]}
                  >
                    <Image source={{ uri: item.image }} style={styles.collectionImg} />
                    <LinearGradient
                      colors={['rgba(0,0,0,0.18)', 'rgba(0,0,0,0.72)']}
                      style={styles.collectionGradient}
                    >
                      {isSelected && (
                        <View style={styles.collectionCheck}>
                          <TickCircle size={14} color={paperTheme.colors.primary} variant="Bold" />
                        </View>
                      )}
                      <Text style={styles.collectionText}>{item.label}</Text>
                    </LinearGradient>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          <View style={styles.feedHeader}>
            <View style={styles.tabBar}>
              {[
                { id: 'trending', label: 'Trending' },
                { id: 'fresh', label: 'Fresh' },
                { id: 'top', label: 'Top Rated' },
              ].map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <TouchableOpacity
                    key={tab.id}
                    onPress={() => setActiveTab(tab.id as FeedTab)}
                    style={[
                      styles.tabItem,
                      isActive && { borderBottomColor: paperTheme.colors.primary },
                    ]}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.tabText,
                        {
                          color: isActive ? paperTheme.colors.onSurface : textMuted,
                          fontFamily: isActive ? 'Montserrat_700Bold' : 'Montserrat_500Medium',
                        },
                      ]}
                    >
                      {tab.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {currentFeed.loading && currentFeed.items.length === 0 ? (
            <MasonrySkeleton isLight={isLight} count={6} />
          ) : (
            <MasonryGrid
              data={currentFeed.items}
              onPressItem={navigateToWallpaper}
              renderTopRight={renderFavoriteAction}
              surfaceBg={surfaceBg}
              subtleBorder={subtleBorder}
            />
          )}

          {currentFeed.hasMore && !currentFeed.loading && (
            <TouchableOpacity
              onPress={loadMoreWallpapers}
              disabled={loadingMore}
              activeOpacity={0.8}
              style={[styles.loadMoreButton, { backgroundColor: surfaceBg, borderColor: subtleBorder }]}
            >
              <Text style={[styles.loadMoreText, { color: paperTheme.colors.onSurface }]}>
                {loadingMore ? t('common.loading') : 'Explore More'}
              </Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      </ThemedView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  container: { flex: 1 },
  scrollView: { flex: 1 },

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 16,
  },
  brandTitle: {
    fontFamily: 'Montserrat_800ExtraBold',
    fontSize: FontSizes.h3 + 1,
    letterSpacing: 1.8,
    lineHeight: 24,
  },
  brandSubtitle: {
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: 9,
    letterSpacing: 2.6,
    marginTop: 2,
  },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  modalOverlay: {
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
    marginBottom: 16,
  },
  sheetTitle: {
    fontFamily: 'Montserrat_700Bold',
    fontSize: FontSizes.h4,
    marginBottom: 20,
    textAlign: 'center',
  },
  themeRow: { flexDirection: 'row', gap: 12 },
  themeCard: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 10,
    borderRadius: 16,
    borderWidth: 1.5,
    alignItems: 'center',
    gap: 10,
  },
  themePreview: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  themeDot: { width: 14, height: 14, borderRadius: 7 },
  themeLabel: { fontFamily: 'Montserrat_600SemiBold', fontSize: FontSizes.bodySmall },

  heroSection: { marginHorizontal: 16, marginBottom: 22 },
  heroCard: { height: HERO_HEIGHT, borderRadius: 24, overflow: 'hidden', borderWidth: 1 },
  heroImage: { width: '100%', height: '100%' },
  heroTopRow: { position: 'absolute', top: 14, right: 14, zIndex: 2 },
  heroStatsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(0, 0, 0, 0.52)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  heroStatsText: { color: '#FFFFFF', fontFamily: 'Montserrat_600SemiBold', fontSize: 10 },
  statsDivider: {
    width: 1,
    height: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    marginHorizontal: 2,
  },
  heroGradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 165,
    justifyContent: 'flex-end',
    padding: 18,
  },
  heroFooterRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 12,
  },
  heroInfo: { flex: 1, gap: 5 },
  heroBadge: {
    fontFamily: 'Montserrat_700Bold',
    fontSize: 9,
    color: '#81D4FA',
    letterSpacing: 1.8,
  },
  heroTitle: {
    fontFamily: 'Montserrat_700Bold',
    fontSize: FontSizes.h3,
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
  heroMeta: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  heroMetaText: {
    fontFamily: 'Montserrat_500Medium',
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.78)',
  },
  dotSeparator: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.4)',
  },
  heroCtaCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  section: { marginBottom: 20 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  sectionTitle: { fontFamily: 'Montserrat_700Bold', fontSize: FontSizes.h4, letterSpacing: 0.2 },
  sectionCount: { fontFamily: 'Montserrat_500Medium', fontSize: 11 },
  collectionsScroll: { paddingHorizontal: 20, gap: 12 },
  collectionCard: { width: 126, height: 76, borderRadius: 16, overflow: 'hidden' },
  collectionImg: { width: '100%', height: '100%' },
  collectionGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  collectionCheck: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    borderRadius: 10,
    padding: 2,
  },
  collectionText: {
    color: '#FFFFFF',
    fontFamily: 'Montserrat_700Bold',
    fontSize: 11,
    textAlign: 'center',
    letterSpacing: 0.2,
  },

  feedHeader: { paddingHorizontal: 20, marginBottom: 14 },
  tabBar: {
    flexDirection: 'row',
    gap: 22,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(150, 150, 150, 0.12)',
  },
  tabItem: { paddingBottom: 10, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabText: { fontSize: FontSizes.bodySmall + 1, letterSpacing: 0.2 },

  cardFavBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    overflow: 'hidden',
  },
  cardFavBlur: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },

  loadMoreButton: {
    alignSelf: 'center',
    marginTop: 14,
    paddingVertical: 12,
    paddingHorizontal: 32,
    borderRadius: 24,
    borderWidth: 1,
  },
  loadMoreText: { fontFamily: 'Montserrat_600SemiBold', fontSize: FontSizes.bodySmall + 1 },
} as const);