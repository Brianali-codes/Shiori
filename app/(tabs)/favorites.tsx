import React, { useState, useCallback } from 'react';
import {
  StyleSheet,
  View,
  FlatList,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Image,
} from 'react-native';
import { Text, useTheme } from 'react-native-paper';
import { ThemedView } from '@/components/ThemedComponents';
import { MasonryGrid, MasonrySkeleton } from '@/components/MasonryGrid';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { WallpaperPreview } from '../services/wallhaven';
import { useFavorites } from '@/contexts/FavoritesContext';
import { Heart, Trash, Grid3, Fatrows, ArrowRight2 } from 'iconsax-react-nativejs';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { FontSizes } from '@/constants/FontSizes';
import { useThemeContext } from '@/contexts/ThemeContext';
import { useTranslation } from 'react-i18next';

export default function FavoritesScreen() {
  const { t } = useTranslation();
  const { favorites, loading, removeFavorite, refreshFavorites } = useFavorites();
  const [refreshing, setRefreshing] = useState(false);
  const [isGridLayout, setIsGridLayout] = useState(true);

  const theme = useTheme();
  const { theme: appTheme } = useThemeContext();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const isLight = appTheme === 'light';
  const surfaceBg = isLight ? 'rgba(0, 0, 0, 0.035)' : 'rgba(255, 255, 255, 0.05)';
  const subtleBorder = isLight ? 'rgba(0, 0, 0, 0.07)' : 'rgba(255, 255, 255, 0.08)';
  const textMuted = isLight ? 'rgba(0, 0, 0, 0.5)' : 'rgba(255, 255, 255, 0.55)';
  const iconColor = isLight ? theme.colors.onSurface : '#FFFFFF';

  const floatingTabBarClearance = 56 + Math.max(insets.bottom + 8, 18) + 20;

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshFavorites();
    setRefreshing(false);
  };

  const navigateToWallpaper = useCallback(
    (id: string) => router.push(`/wallpaper/${id}`),
    [router]
  );

  const renderRemoveAction = useCallback(
    (item: WallpaperPreview) => (
      <TouchableOpacity
        style={styles.removeBtn}
        onPress={(e) => {
          e.stopPropagation();
          removeFavorite(item.id);
        }}
        activeOpacity={0.8}
      >
        <BlurView intensity={28} tint="dark" style={styles.blurCircle}>
          <Trash size={16} color="#FF6B81" variant="Outline" />
        </BlurView>
      </TouchableOpacity>
    ),
    [removeFavorite]
  );

  const renderListFavorite = useCallback(
    ({ item }: { item: WallpaperPreview }) => (
      <TouchableOpacity
        style={[styles.listCard, { backgroundColor: surfaceBg, borderColor: subtleBorder }]}
        onPress={() => navigateToWallpaper(item.id)}
        activeOpacity={0.9}
      >
        <Image
          source={{ uri: item.thumbs?.large || item.thumbs?.small || item.path }}
          style={styles.listThumb}
        />

        <View style={styles.listBody}>
          <Text style={[styles.listResolution, { color: theme.colors.onSurface }]}>
            {item.resolution}
          </Text>
          <Text style={[styles.listMeta, { color: textMuted }]}>
            {(item.category || 'General').toUpperCase()}
          </Text>
          {item.colors && item.colors.length > 0 && (
            <View style={[styles.paletteRow, { marginTop: 8 }]}>
              {item.colors.slice(0, 4).map((hex, idx) => (
                <View key={`${item.id}-lc-${idx}`} style={[styles.paletteDot, { backgroundColor: hex }]} />
              ))}
            </View>
          )}
        </View>

        <View style={styles.listActions}>
          <TouchableOpacity
            style={[styles.listActionBtn, { backgroundColor: 'rgba(255, 107, 129, 0.12)' }]}
            onPress={(e) => {
              e.stopPropagation();
              removeFavorite(item.id);
            }}
            activeOpacity={0.75}
          >
            <Trash size={17} color="#FF6B81" variant="Outline" />
          </TouchableOpacity>
          <ArrowRight2 size={16} color={textMuted} variant="Outline" />
        </View>
      </TouchableOpacity>
    ),
    [surfaceBg, subtleBorder, theme.colors.onSurface, textMuted, navigateToWallpaper, removeFavorite]
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ThemedView style={styles.container}>
        <StatusBar style={isLight ? 'dark' : 'light'} />
        <Stack.Screen options={{ headerShown: false }} />

        <View style={styles.header}>
          <View>
            <Text style={[styles.headerTitle, { color: theme.colors.onSurface }]}>
              {t('favorites.title').toUpperCase()}
            </Text>
            <Text style={[styles.headerSubtitle, { color: textMuted }]}>
              {t('favorites.savedCount', { count: favorites.length }).toUpperCase()}
            </Text>
          </View>

          {favorites.length > 0 && (
            <TouchableOpacity
              style={[styles.iconButton, { backgroundColor: surfaceBg, borderColor: subtleBorder }]}
              onPress={() => setIsGridLayout(!isGridLayout)}
              activeOpacity={0.75}
            >
              {isGridLayout ? (
                <Fatrows size={18} color={iconColor} variant="Outline" />
              ) : (
                <Grid3 size={18} color={iconColor} variant="Outline" />
              )}
            </TouchableOpacity>
          )}
        </View>

        {loading ? (
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: floatingTabBarClearance }}
          >
            <MasonrySkeleton isLight={isLight} count={6} />
          </ScrollView>
        ) : favorites.length === 0 ? (
          <View style={[styles.emptyContainer, { paddingBottom: floatingTabBarClearance }]}>
            <View style={[styles.emptyIconCircle, { backgroundColor: surfaceBg, borderColor: subtleBorder }]}>
              <Heart size={36} color={theme.colors.primary} variant="Broken" />
            </View>
            <Text style={[styles.emptyTitle, { color: theme.colors.onSurface }]}>
              {t('favorites.emptyTitle')}
            </Text>
            <Text style={[styles.emptySubtext, { color: textMuted }]}>
              {t('favorites.emptySubtitle')}
            </Text>
            <TouchableOpacity
              style={[styles.exploreBtn, { backgroundColor: theme.colors.primary }]}
              onPress={() => router.replace('/explore')}
              activeOpacity={0.85}
            >
              <Text style={[styles.exploreBtnText, { color: theme.colors.onPrimary }]}>
                {t('favorites.exploreButton')}
              </Text>
            </TouchableOpacity>
          </View>
        ) : isGridLayout ? (
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: floatingTabBarClearance }}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                colors={[theme.colors.primary]}
                tintColor={theme.colors.primary}
              />
            }
          >
            <MasonryGrid
              data={favorites}
              onPressItem={navigateToWallpaper}
              renderTopRight={renderRemoveAction}
              surfaceBg={surfaceBg}
              subtleBorder={subtleBorder}
            />
          </ScrollView>
        ) : (
          <FlatList
            data={favorites}
            renderItem={renderListFavorite}
            keyExtractor={(item) => item.id}
            contentContainerStyle={[styles.listContent, { paddingBottom: floatingTabBarClearance }]}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                colors={[theme.colors.primary]}
                tintColor={theme.colors.primary}
              />
            }
          />
        )}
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
    paddingBottom: 16,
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
    letterSpacing: 2.2,
    marginTop: 2,
  },
  iconButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  emptyIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 18,
  },
  emptyTitle: {
    fontFamily: 'Montserrat_700Bold',
    fontSize: FontSizes.h4,
    marginBottom: 6,
    textAlign: 'center',
  },
  emptySubtext: {
    fontFamily: 'Montserrat_500Medium',
    fontSize: FontSizes.bodySmall,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  exploreBtn: {
    paddingHorizontal: 28,
    paddingVertical: 13,
    borderRadius: 24,
  },
  exploreBtnText: {
    fontFamily: 'Montserrat_700Bold',
    fontSize: FontSizes.bodySmall + 1,
  },

  removeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    overflow: 'hidden',
  },
  blurCircle: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },

  listContent: { paddingHorizontal: 16, gap: 12 },
  listCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 20,
    borderWidth: 1,
    gap: 14,
  },
  listThumb: { width: 72, height: 92, borderRadius: 14 },
  listBody: { flex: 1 },
  listResolution: { fontFamily: 'Montserrat_700Bold', fontSize: 14 },
  listMeta: { fontFamily: 'Montserrat_600SemiBold', fontSize: 10, letterSpacing: 1.2, marginTop: 3 },
  paletteRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  paletteDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.45)',
  },
  listActions: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingRight: 4 },
  listActionBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
});