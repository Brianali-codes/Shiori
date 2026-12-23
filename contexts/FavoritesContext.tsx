import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
} from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { WallpaperPreview } from '@/app/services/wallhaven';

export const FAVORITES_STORAGE_KEY = '@shiori_favorites';

interface FavoritesContextValue {
  favorites: WallpaperPreview[];
  favoriteIds: Set<string>;
  loading: boolean;
  isFavorite: (id: string) => boolean;
  toggleFavorite: (wallpaper: WallpaperPreview) => Promise<boolean>;
  removeFavorite: (id: string) => Promise<void>;
  clearFavorites: () => Promise<void>;
  refreshFavorites: () => Promise<void>;
}

const FavoritesContext = createContext<FavoritesContextValue | undefined>(undefined);

export const FavoritesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [favorites, setFavorites] = useState<WallpaperPreview[]>([]);
  const [loading, setLoading] = useState(true);

  const refreshFavorites = useCallback(async () => {
    try {
      const saved = await AsyncStorage.getItem(FAVORITES_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        setFavorites(Array.isArray(parsed) ? parsed : []);
      } else {
        setFavorites([]);
      }
    } catch (error) {
      console.error('Failed to load favorites:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshFavorites();
  }, [refreshFavorites]);

  const favoriteIds = useMemo(
    () => new Set(favorites.map((item) => String(item.id))),
    [favorites]
  );

  const isFavorite = useCallback(
    (id: string) => favoriteIds.has(String(id)),
    [favoriteIds]
  );

  const toggleFavorite = useCallback(async (wallpaper: WallpaperPreview): Promise<boolean> => {
    const targetId = String(wallpaper.id);
    let nowFavorite = false;

    setFavorites((prev) => {
      const exists = prev.some((item) => String(item.id) === targetId);
      nowFavorite = !exists;
      const updated = exists
        ? prev.filter((item) => String(item.id) !== targetId)
        : [wallpaper, ...prev];

      AsyncStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(updated)).catch((err) =>
        console.error('Failed to persist favorites:', err)
      );
      return updated;
    });

    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }

    return nowFavorite;
  }, []);

  const removeFavorite = useCallback(async (id: string) => {
    const targetId = String(id);
    setFavorites((prev) => {
      const updated = prev.filter((item) => String(item.id) !== targetId);
      AsyncStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(updated)).catch((err) =>
        console.error('Failed to persist favorites:', err)
      );
      return updated;
    });

    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
  }, []);

  const clearFavorites = useCallback(async () => {
    setFavorites([]);
    try {
      await AsyncStorage.removeItem(FAVORITES_STORAGE_KEY);
    } catch (error) {
      console.error('Failed to clear favorites:', error);
    }
  }, []);

  const value = useMemo(
    () => ({
      favorites,
      favoriteIds,
      loading,
      isFavorite,
      toggleFavorite,
      removeFavorite,
      clearFavorites,
      refreshFavorites,
    }),
    [
      favorites,
      favoriteIds,
      loading,
      isFavorite,
      toggleFavorite,
      removeFavorite,
      clearFavorites,
      refreshFavorites,
    ]
  );

  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
};

export function useFavorites(): FavoritesContextValue {
  const ctx = useContext(FavoritesContext);
  if (!ctx) {
    throw new Error('useFavorites must be used within a FavoritesProvider');
  }
  return ctx;
}