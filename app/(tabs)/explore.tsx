import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  StyleSheet,
  View,
  RefreshControl,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  StyleProp,
  ViewStyle,
  TextInput,
  Modal,
  Animated,
  Image,
} from 'react-native';
import { Text, ActivityIndicator, useTheme } from 'react-native-paper';
import { ThemedView } from '@/components/ThemedComponents';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { wallhavenAPI, WallpaperPreview } from '../services/wallhaven';
import { useFavorites } from '@/contexts/FavoritesContext';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import {
  Heart,
  SearchNormal1,
  Setting4,
  ArrowLeft2,
  ArrowRight2,
  CloseCircle,
  TickCircle,
} from 'iconsax-react-nativejs';
import { FontSizes } from '@/constants/FontSizes';
import { useThemeContext } from '@/contexts/ThemeContext';
import { useTranslation } from 'react-i18next';

const { width: screenWidth } = Dimensions.get('window');
const COLUMN_COUNT = 2;
const ITEM_MARGIN = 12;
const CONTAINER_PADDING = 16;
const ITEM_WIDTH =
  (screenWidth - CONTAINER_PADDING * 2 - ITEM_MARGIN * (COLUMN_COUNT - 1)) / COLUMN_COUNT;

const QUICK_TAGS = [
  'minimal',
  'cyberpunk',
  'amoled',
  'anime',
  'nature',
  'space',
  'abstract',
  'architecture',
];

const COLOR_FILTERS = [
  { hex: '000000', label: 'Black' },
  { hex: '424153', label: 'Slate' },
  { hex: 'cc3333', label: 'Crimson' },
  { hex: 'ff9900', label: 'Amber' },
  { hex: '77cc33', label: 'Emerald' },
  { hex: '66cccc', label: 'Cyan' },
  { hex: '0066cc', label: 'Cobalt' },
  { hex: '9966cc', label: 'Violet' },
];

interface MasonryItem extends WallpaperPreview {
  height: number;
  uniqueId: string;
}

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

const MasonryGrid: React.FC<{
  data: MasonryItem[];
  renderItem: (item: MasonryItem, index: number) => React.ReactElement;
  refreshControl?: React.ReactElement<any>;
  ListFooterComponent?: () => React.ReactElement | null;
  contentContainerStyle?: StyleProp<ViewStyle>;
}> = ({ data, renderItem, refreshControl, ListFooterComponent, contentContainerStyle }) => {
  const columns = useMemo(() => {
    const cols: MasonryItem[][] = Array.from({ length: COLUMN_COUNT }, () => []);
    const colHeights = Array(COLUMN_COUNT).fill(0);

    data.forEach((item) => {
      const shortestIdx = colHeights.indexOf(Math.min(...colHeights));
      cols[shortestIdx].push(item);
      colHeights[shortestIdx] += item.height + ITEM_MARGIN;
    });

    return cols;
  }, [data]);

  return (
    <ScrollView
      refreshControl={refreshControl}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={contentContainerStyle}
    >
      <View style={styles.masonryContainer}>
        {columns.map((columnData, columnIndex) => (
          <View key={columnIndex} style={styles.column}>
            {columnData.map((item, itemIndex) => renderItem(item, itemIndex))}
          </View>
        ))}
      </View>
      {ListFooterComponent && <ListFooterComponent />}
    </ScrollView>
  );
};

export default function ExploreScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ q?: string; color?: string }>();
  const tagQuery = Array.isArray(params.q) ? params.q[0] : params.q;
  const colorParam = Array.isArray(params.color) ? params.color[0] : params.color;
  const normalizedColorParam = colorParam ? colorParam.replace('#', '').toLowerCase() : '';

  const theme = useTheme();
  const { theme: appTheme } = useThemeContext();
  const { isFavorite, toggleFavorite } = useFavorites();
  const insets = useSafeAreaInsets();

  const isLight = appTheme === 'light';
  const surfaceBg = isLight ? 'rgba(0, 0, 0, 0.035)' : 'rgba(255, 255, 255, 0.05)';
  const subtleBorder = isLight ? 'rgba(0, 0, 0, 0.07)' : 'rgba(255, 255, 255, 0.08)';
  const textMuted = isLight ? 'rgba(0, 0, 0, 0.5)' : 'rgba(255, 255, 255, 0.55)';
  const iconColor = isLight ? theme.colors.onSurface : '#FFFFFF';

  const floatingTabBarClearance = 56 + Math.max(insets.bottom + 8, 18) + 20;

  const [wallpapers, setWallpapers] = useState<MasonryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [searchInput, setSearchInput] = useState(tagQuery || '');
  const [debouncedQuery, setDebouncedQuery] = useState(tagQuery || '');
  const [selectedSort, setSelectedSort] = useState('date_added');
  const [selectedOrder, setSelectedOrder] = useState('desc');
  const [selectedColor, setSelectedColor] = useState<string>(normalizedColorParam);

  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [filterSheetVisible, setFilterSheetVisible] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const hasActiveFilters =
    selectedSort !== 'date_added' || selectedOrder !== 'desc' || selectedColor !== '';

  useEffect(() => {
    if (tagQuery !== undefined) {
      setSearchInput(tagQuery);
      setDebouncedQuery(tagQuery);
    }
  }, [tagQuery]);

  useEffect(() => {
    if (colorParam !== undefined) {
      setSelectedColor(colorParam.replace('#', '').toLowerCase());
    }
  }, [colorParam]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const sortOptions = useMemo(
    () => [
      { id: 'date_added', label: t('explore.sort.date_added') },
      { id: 'relevance', label: t('explore.sort.relevance') },
      { id: 'random', label: t('explore.sort.random') },
      { id: 'views', label: t('explore.sort.views') },
      { id: 'favorites', label: t('explore.sort.favorites') },
      { id: 'toplist', label: t('explore.sort.toplist') },
    ],
    [t]
  );

  const orderOptions = useMemo(
    () => [
      { id: 'desc', label: t('explore.orders.desc') },
      { id: 'asc', label: t('explore.orders.asc') },
    ],
    [t]
  );

  const calculateItemHeight = (resolution: string): number => {
    if (!resolution) return 220;
    const [w, h] = resolution.split('x').map(Number);
    if (!w || !h) return 220;

    const calculatedHeight = ITEM_WIDTH * (h / w);
    return Math.max(165, Math.min(340, calculatedHeight));
  };

  const fetchWallpapers = useCallback(
    async (targetPage: number, isRefresh = false) => {
      try {
        setErrorMessage(null);
        if (!isRefresh && targetPage === 1) {
          setLoading(true);
        }

        const response = await wallhavenAPI.search({
          q: debouncedQuery || undefined,
          sorting: selectedSort as any,
          order: selectedOrder as any,
          colors: selectedColor || undefined,
          page: targetPage,
          purity: '100',
        });

        if (!response?.data || response.data.length === 0) {
          setWallpapers([]);
          setHasMore(false);
          return;
        }

        const masonryItems: MasonryItem[] = response.data.map((wallpaper, index) => ({
          ...wallpaper,
          height: calculateItemHeight(wallpaper.resolution),
          uniqueId: `${wallpaper.id}_${targetPage}_${index}`,
        }));

        setWallpapers(masonryItems);
        setHasMore(response.data.length > 0);
      } catch (error: any) {
        console.error('Error loading wallpapers:', error);
        setErrorMessage(error?.message || t('explore.loadError'));
        setWallpapers([]);
      } finally {
        setLoading(false);
        setLoadingMore(false);
        setRefreshing(false);
      }
    },
    [debouncedQuery, selectedSort, selectedOrder, selectedColor, t]
  );

  useEffect(() => {
    if (page !== 1) {
      setPage(1);
    } else {
      fetchWallpapers(1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedQuery, selectedSort, selectedOrder, selectedColor]);

  useEffect(() => {
    fetchWallpapers(page);
  }, [page, fetchWallpapers]);

  const onRefresh = async () => {
    setRefreshing(true);
    if (page !== 1) {
      setPage(1);
    } else {
      await fetchWallpapers(1, true);
    }
  };

  const loadMore = () => {
    if (!loadingMore && hasMore) {
      setLoadingMore(true);
      setPage((prev) => prev + 1);
    }
  };

  const loadPrevious = () => {
    if (page > 1 && !loadingMore) {
      setLoadingMore(true);
      setPage((prev) => prev - 1);
    }
  };

  const resetFilters = () => {
    setSelectedSort('date_added');
    setSelectedOrder('desc');
    setSelectedColor('');
  };

  const renderWallpaper = (item: MasonryItem) => {
    const saved = isFavorite(item.id);

    return (
      <TouchableOpacity
        key={item.uniqueId}
        style={[
          styles.wallpaperCard,
          { height: item.height, backgroundColor: surfaceBg, borderColor: subtleBorder },
        ]}
        onPress={() => router.push(`/wallpaper/${item.id}`)}
        activeOpacity={0.9}
      >
        <Image
          source={{ uri: item.thumbs?.large || item.thumbs?.original }}
          style={styles.wallpaperImage}
        />

        <TouchableOpacity
          style={styles.favoriteBtn}
          onPress={(e) => {
            e.stopPropagation();
            toggleFavorite(item);
          }}
          activeOpacity={0.8}
        >
          <BlurView intensity={28} tint="dark" style={styles.blurView}>
            <Heart
              size={18}
              color={saved ? '#FF4D6D' : '#FFFFFF'}
              variant={saved ? 'Bold' : 'Outline'}
            />
          </BlurView>
        </TouchableOpacity>

        <LinearGradient colors={['transparent', 'rgba(0,0,0,0.8)']} style={styles.infoGradient}>
          <View style={styles.cardFooterRow}>
            <View style={styles.resolutionPill}>
              <Text style={styles.resolutionText}>{item.resolution}</Text>
            </View>

            {item.colors && item.colors.length > 0 && (
              <View style={styles.paletteRow}>
                {item.colors.slice(0, 3).map((hex, idx) => (
                  <View key={`${item.id}-c-${idx}`} style={[styles.paletteDot, { backgroundColor: hex }]} />
                ))}
              </View>
            )}
          </View>
        </LinearGradient>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ThemedView style={styles.container}>
        <StatusBar style={isLight ? 'dark' : 'light'} />
        <Stack.Screen options={{ headerShown: false }} />

        <View style={styles.header}>
          <View>
            <Text style={[styles.headerTitle, { color: theme.colors.onSurface }]}>
              {t('explore.title').toUpperCase()}
            </Text>
            <Text style={[styles.headerSubtitle, { color: textMuted }]}>DISCOVER & FILTER</Text>
          </View>

          <TouchableOpacity
            style={[
              styles.filterBtn,
              {
                backgroundColor: hasActiveFilters ? theme.colors.primaryContainer : surfaceBg,
                borderColor: hasActiveFilters ? theme.colors.primary : subtleBorder,
              },
            ]}
            onPress={() => setFilterSheetVisible(true)}
            activeOpacity={0.75}
          >
            <Setting4
              size={18}
              color={hasActiveFilters ? theme.colors.primary : iconColor}
              variant="Outline"
            />
            {hasActiveFilters && (
              <View style={[styles.activeDot, { backgroundColor: theme.colors.primary }]} />
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.searchWrapper}>
          <View style={[styles.searchBox, { backgroundColor: surfaceBg, borderColor: subtleBorder }]}>
            <SearchNormal1 size={18} color={textMuted} variant="Outline" />
            <TextInput
              value={searchInput}
              onChangeText={setSearchInput}
              placeholder={t('explore.searchPlaceholder')}
              placeholderTextColor={textMuted}
              style={[styles.searchInput, { color: theme.colors.onSurface }]}
              returnKeyType="search"
              autoCorrect={false}
            />
            {searchInput.length > 0 && (
              <TouchableOpacity onPress={() => setSearchInput('')} hitSlop={8}>
                <CloseCircle size={18} color={textMuted} variant="Bold" />
              </TouchableOpacity>
            )}
          </View>
        </View>

        <View style={styles.tagsSection}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tagsScroll}
          >
            {selectedColor ? (
              <TouchableOpacity
                onPress={() => setSelectedColor('')}
                activeOpacity={0.8}
                style={[
                  styles.tagChip,
                  styles.activeColorChip,
                  {
                    backgroundColor: theme.colors.primaryContainer,
                    borderColor: theme.colors.primary,
                  },
                ]}
              >
                <View style={[styles.activeColorDot, { backgroundColor: `#${selectedColor}` }]} />
                <Text style={[styles.tagChipText, { color: theme.colors.primary }]}>
                  #{selectedColor.toUpperCase()}
                </Text>
                <CloseCircle size={14} color={theme.colors.primary} variant="Bold" />
              </TouchableOpacity>
            ) : null}

            {QUICK_TAGS.map((tag) => {
              const isSelected = debouncedQuery.toLowerCase() === tag;
              return (
                <TouchableOpacity
                  key={tag}
                  onPress={() => setSearchInput(isSelected ? '' : tag)}
                  activeOpacity={0.8}
                  style={[
                    styles.tagChip,
                    {
                      backgroundColor: isSelected ? theme.colors.primary : surfaceBg,
                      borderColor: isSelected ? theme.colors.primary : subtleBorder,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.tagChipText,
                      { color: isSelected ? theme.colors.onPrimary : textMuted },
                    ]}
                  >
                    #{tag}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        <View style={styles.contentContainer}>
          {loading ? (
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: floatingTabBarClearance }}
            >
              <View style={styles.masonryContainer}>
                <View style={styles.column}>
                  <SkeletonItem isLight={isLight} style={[styles.skeletonCard, { height: 240 }]} />
                  <SkeletonItem isLight={isLight} style={[styles.skeletonCard, { height: 190 }]} />
                  <SkeletonItem isLight={isLight} style={[styles.skeletonCard, { height: 260 }]} />
                </View>
                <View style={styles.column}>
                  <SkeletonItem isLight={isLight} style={[styles.skeletonCard, { height: 195 }]} />
                  <SkeletonItem isLight={isLight} style={[styles.skeletonCard, { height: 270 }]} />
                  <SkeletonItem isLight={isLight} style={[styles.skeletonCard, { height: 210 }]} />
                </View>
              </View>
            </ScrollView>
          ) : wallpapers.length === 0 ? (
            <ScrollView
              contentContainerStyle={[styles.emptyScrollContent, { paddingBottom: floatingTabBarClearance }]}
              refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.emptyContainer}>
                <SearchNormal1
                  size={48}
                  color={theme.colors.primary}
                  variant="Broken"
                  style={styles.emptyIcon}
                />
                <Text style={[styles.emptyTitle, { color: theme.colors.onSurface }]}>
                  {errorMessage ? t('explore.connectionError') : t('explore.noWallpapers')}
                </Text>
                <Text style={[styles.emptySubtitle, { color: textMuted }]}>
                  {errorMessage
                    ? errorMessage
                    : debouncedQuery
                    ? t('explore.noResultsForQuery', { query: debouncedQuery })
                    : t('explore.noResultsForFilter')}
                </Text>

                {(debouncedQuery.length > 0 || hasActiveFilters) && (
                  <TouchableOpacity
                    style={[styles.clearSearchButton, { backgroundColor: theme.colors.primaryContainer }]}
                    onPress={() => {
                      setSearchInput('');
                      resetFilters();
                    }}
                  >
                    <Text style={[styles.clearSearchText, { color: theme.colors.primary }]}>
                      {t('explore.clearSearch')}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </ScrollView>
          ) : (
            <MasonryGrid
              data={wallpapers}
              renderItem={renderWallpaper}
              contentContainerStyle={{ paddingBottom: floatingTabBarClearance }}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={onRefresh}
                  colors={[theme.colors.primary]}
                  tintColor={theme.colors.primary}
                />
              }
              ListFooterComponent={() =>
                hasMore ? (
                  <View style={styles.paginationRow}>
                    {page > 1 && (
                      <TouchableOpacity
                        style={[
                          styles.paginationBtn,
                          { backgroundColor: surfaceBg, borderColor: subtleBorder },
                        ]}
                        onPress={loadPrevious}
                        disabled={loadingMore}
                        activeOpacity={0.8}
                      >
                        <ArrowLeft2 size={16} color={theme.colors.onSurface} variant="Outline" />
                        <Text style={[styles.paginationText, { color: theme.colors.onSurface }]}>
                          {t('common.previous')}
                        </Text>
                      </TouchableOpacity>
                    )}

                    <TouchableOpacity
                      style={[
                        styles.paginationBtn,
                        { backgroundColor: surfaceBg, borderColor: subtleBorder },
                      ]}
                      onPress={loadMore}
                      disabled={loadingMore}
                      activeOpacity={0.8}
                    >
                      {loadingMore ? (
                        <ActivityIndicator size="small" color={theme.colors.primary} />
                      ) : (
                        <>
                          <Text style={[styles.paginationText, { color: theme.colors.onSurface }]}>
                            {t('common.next')}
                          </Text>
                          <ArrowRight2 size={16} color={theme.colors.onSurface} variant="Outline" />
                        </>
                      )}
                    </TouchableOpacity>
                  </View>
                ) : null
              }
            />
          )}
        </View>

        <Modal
          visible={filterSheetVisible}
          transparent={true}
          animationType="slide"
          onRequestClose={() => setFilterSheetVisible(false)}
        >
          <TouchableOpacity
            style={styles.modalOverlay}
            activeOpacity={1}
            onPress={() => setFilterSheetVisible(false)}
          >
            <View
              style={[
                styles.sheetContent,
                {
                  backgroundColor: theme.colors.elevation.level3,
                  borderColor: subtleBorder,
                  paddingBottom: Math.max(insets.bottom + 16, 28),
                },
              ]}
              onStartShouldSetResponder={() => true}
            >
              <View style={[styles.sheetHandle, { backgroundColor: subtleBorder }]} />

              <View style={styles.sheetHeaderRow}>
                <Text style={[styles.sheetTitle, { color: theme.colors.onSurface }]}>
                  {t('explore.filters')}
                </Text>
                {hasActiveFilters && (
                  <TouchableOpacity onPress={resetFilters} activeOpacity={0.7}>
                    <Text style={[styles.resetText, { color: theme.colors.primary }]}>Reset</Text>
                  </TouchableOpacity>
                )}
              </View>

              <Text style={[styles.sheetSectionLabel, { color: textMuted }]}>
                {t('explore.sortBy').toUpperCase()}
              </Text>
              <View style={styles.chipWrap}>
                {sortOptions.map((sort) => {
                  const isSelected = selectedSort === sort.id;
                  return (
                    <TouchableOpacity
                      key={sort.id}
                      onPress={() => setSelectedSort(sort.id)}
                      style={[
                        styles.sheetChip,
                        {
                          backgroundColor: isSelected ? theme.colors.primaryContainer : surfaceBg,
                          borderColor: isSelected ? theme.colors.primary : subtleBorder,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.sheetChipText,
                          { color: isSelected ? theme.colors.primary : theme.colors.onSurface },
                        ]}
                      >
                        {sort.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.sheetSectionLabel, { color: textMuted }]}>
                {t('explore.order').toUpperCase()}
              </Text>
              <View style={styles.chipWrap}>
                {orderOptions.map((order) => {
                  const isSelected = selectedOrder === order.id;
                  return (
                    <TouchableOpacity
                      key={order.id}
                      onPress={() => setSelectedOrder(order.id)}
                      style={[
                        styles.sheetChip,
                        {
                          backgroundColor: isSelected ? theme.colors.primaryContainer : surfaceBg,
                          borderColor: isSelected ? theme.colors.primary : subtleBorder,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.sheetChipText,
                          { color: isSelected ? theme.colors.primary : theme.colors.onSurface },
                        ]}
                      >
                        {order.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.sheetSectionLabel, { color: textMuted }]}>COLOR PALETTE</Text>
              <View style={styles.colorRow}>
                {COLOR_FILTERS.map((c) => {
                  const isSelected = selectedColor === c.hex;
                  return (
                    <TouchableOpacity
                      key={c.hex}
                      onPress={() => setSelectedColor(isSelected ? '' : c.hex)}
                      style={[
                        styles.colorSwatch,
                        {
                          backgroundColor: `#${c.hex}`,
                          borderColor: isSelected ? theme.colors.primary : 'rgba(255,255,255,0.25)',
                          borderWidth: isSelected ? 2.5 : 1,
                        },
                      ]}
                      activeOpacity={0.8}
                    >
                      {isSelected && <TickCircle size={14} color="#FFFFFF" variant="Bold" />}
                    </TouchableOpacity>
                  );
                })}
              </View>

              <TouchableOpacity
                style={[styles.applyBtn, { backgroundColor: theme.colors.primary }]}
                onPress={() => setFilterSheetVisible(false)}
                activeOpacity={0.85}
              >
                <Text style={[styles.applyBtnText, { color: theme.colors.onPrimary }]}>
                  {t('common.done')}
                </Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </Modal>
      </ThemedView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  container: { flex: 1 },

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 12,
  },
  headerTitle: {
    fontFamily: 'Montserrat_800ExtraBold',
    fontSize: FontSizes.h3 + 1,
    letterSpacing: 1.8,
    lineHeight: 24,
  },
  headerSubtitle: {
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: 9,
    letterSpacing: 2.4,
    marginTop: 2,
  },
  filterBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeDot: {
    position: 'absolute',
    top: 9,
    right: 9,
    width: 7,
    height: 7,
    borderRadius: 4,
  },

  searchWrapper: { paddingHorizontal: 16, marginBottom: 12 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 48,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontFamily: 'Montserrat_500Medium',
    fontSize: FontSizes.bodySmall + 1,
    paddingVertical: 0,
  },

  tagsSection: { marginBottom: 14 },
  tagsScroll: { paddingHorizontal: 16, gap: 8 },
  tagChip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 18, borderWidth: 1 },
  activeColorChip: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  activeColorDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.45)',
  },
  tagChipText: { fontFamily: 'Montserrat_600SemiBold', fontSize: 11 },

  contentContainer: { flex: 1, paddingHorizontal: CONTAINER_PADDING },
  masonryContainer: { flexDirection: 'row', justifyContent: 'space-between' },
  column: { width: ITEM_WIDTH },
  skeletonCard: { width: ITEM_WIDTH, borderRadius: 20, marginBottom: ITEM_MARGIN },
  wallpaperCard: {
    width: ITEM_WIDTH,
    marginBottom: ITEM_MARGIN,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
  },
  wallpaperImage: { width: '100%', height: '100%' },
  favoriteBtn: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 34,
    height: 34,
    borderRadius: 17,
    overflow: 'hidden',
    zIndex: 2,
  },
  blurView: { width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center' },
  infoGradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 58,
    justifyContent: 'flex-end',
    padding: 9,
  },
  cardFooterRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  resolutionPill: {
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  resolutionText: { color: '#FFFFFF', fontSize: 9, fontFamily: 'Montserrat_600SemiBold' },
  paletteRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  paletteDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.45)',
  },

  emptyScrollContent: { flexGrow: 1, justifyContent: 'center', alignItems: 'center' },
  emptyContainer: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 40 },
  emptyIcon: { opacity: 0.85, marginBottom: 14 },
  emptyTitle: { fontFamily: 'Montserrat_700Bold', fontSize: FontSizes.h4, marginBottom: 6, textAlign: 'center' },
  emptySubtitle: { fontFamily: 'Montserrat_500Medium', fontSize: FontSizes.bodySmall, textAlign: 'center', lineHeight: 20, marginBottom: 20 },
  clearSearchButton: { paddingHorizontal: 22, paddingVertical: 10, borderRadius: 20 },
  clearSearchText: { fontFamily: 'Montserrat_700Bold', fontSize: FontSizes.bodySmall },

  paginationRow: { flexDirection: 'row', justifyContent: 'center', gap: 12, paddingVertical: 16 },
  paginationBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    gap: 8,
    minWidth: 120,
  },
  paginationText: { fontFamily: 'Montserrat_600SemiBold', fontSize: FontSizes.bodySmall + 1 },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.45)', justifyContent: 'flex-end' },
  sheetContent: { borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: 20, paddingTop: 12, borderTopWidth: 1 },
  sheetHandle: { width: 38, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 14 },
  sheetHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  sheetTitle: { fontFamily: 'Montserrat_700Bold', fontSize: FontSizes.h4 },
  resetText: { fontFamily: 'Montserrat_600SemiBold', fontSize: FontSizes.bodySmall },
  sheetSectionLabel: { fontFamily: 'Montserrat_700Bold', fontSize: 10, letterSpacing: 1.4, marginBottom: 10, marginTop: 6 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  sheetChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 14, borderWidth: 1 },
  sheetChipText: { fontFamily: 'Montserrat_600SemiBold', fontSize: 12 },
  colorRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 20 },
  colorSwatch: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  applyBtn: { height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  applyBtnText: { fontFamily: 'Montserrat_700Bold', fontSize: FontSizes.body },
});