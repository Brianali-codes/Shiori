import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

// Types
export interface Uploader {
  username: string;
  group: string;
  avatar: {
    '200px': string;
    '128px': string;
    '32px': string;
    '20px': string;
  };
}

export interface Tag {
  id: number;
  name: string;
  alias: string;
  category_id: number;
  category: string;
  purity: 'sfw';
  created_at: string;
}

export interface WallpaperPreview {
  id: string;
  uniqueId?: string;
  url: string;
  short_url: string;
  views: number;
  favorites: number;
  source: string;
  purity: 'sfw';
  category: string; // "general", "anime", "people"
  dimension_x: number;
  dimension_y: number;
  resolution: string;
  ratio: string;
  file_size: number;
  file_type: string;
  created_at: string;
  colors: string[];
  path: string;
  thumbs: {
    large: string;
    original: string;
    small: string;
  };
  uploader?: Uploader;
  tags?: Tag[];
}

export interface WallhavenSearchResponse {
  data: WallpaperPreview[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    query: string | null | { id: number; tag: string };
    seed: string | null;
  };
}

export interface SearchParams {
  q?: string;
  categories?: string; // 100/110/111 - General/Anime/People
  purity?: '100'; // Hardcoded strictly to SFW
  sorting?: 'date_added' | 'relevance' | 'random' | 'views' | 'favorites' | 'toplist';
  order?: 'desc' | 'asc';
  topRange?: '1d' | '3d' | '1w' | '1M' | '3M' | '6M' | '1y';
  atleast?: string;
  resolutions?: string;
  ratios?: string; // Defaulted to all portrait ratios
  colors?: string;
  page?: number;
  seed?: string;
  apikey?: string;
}

export interface UserSettings {
  username: string;
  email: string;
  thumb_size: string;
  per_page: number;
  categories: {
    general: boolean;
    anime: boolean;
    people: boolean;
  };
  resolutions: string[];
  aspect_ratios: string[];
  toplist_range: string;
  tag_blacklist: string[];
  user_blacklist: string[];
}

// Matches all vertical wallpapers (9:16, 9:19.5, 9:20, 2:3, 3:4, etc.)
const DEFAULT_PORTRAIT_RATIOS = 'portrait';

const isWeb = Platform.OS === 'web';
const isClient = typeof window !== 'undefined';

const WEB_CORS_PROXIES = [
  (targetUrl: string) => `https://corsproxy.io/?url=${encodeURIComponent(targetUrl)}`,
  (targetUrl: string) => `https://api.allorigins.win/raw?url=${encodeURIComponent(targetUrl)}`,
];

const WEB_FALLBACK_WALLPAPERS: WallpaperPreview[] = [
  {
    id: 'fallback-1',
    url: 'https://unsplash.com/photos/1579546929518',
    short_url: 'https://unsplash.com',
    views: 12400,
    favorites: 840,
    source: '',
    purity: 'sfw',
    category: 'general',
    dimension_x: 1080,
    dimension_y: 1920,
    resolution: '1080x1920',
    ratio: '0.56',
    file_size: 1450000,
    file_type: 'image/jpeg',
    created_at: '2026-01-01 00:00:00',
    colors: ['#38bdf8', '#6366f1', '#0f172a'],
    path: 'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?w=1080&auto=format&fit=crop&q=85',
    thumbs: {
      large: 'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?w=600&auto=format&fit=crop&q=80',
      original: 'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?w=600&auto=format&fit=crop&q=80',
      small: 'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?w=400&auto=format&fit=crop&q=75',
    },
  },
  {
    id: 'fallback-2',
    url: 'https://unsplash.com/photos/1519608487953',
    short_url: 'https://unsplash.com',
    views: 9800,
    favorites: 620,
    source: '',
    purity: 'sfw',
    category: 'general',
    dimension_x: 1080,
    dimension_y: 1920,
    resolution: '1080x1920',
    ratio: '0.56',
    file_size: 1620000,
    file_type: 'image/jpeg',
    created_at: '2026-01-02 00:00:00',
    colors: ['#ec4899', '#3b82f6', '#111827'],
    path: 'https://images.unsplash.com/photo-1519608487953-e999c86e7455?w=1080&auto=format&fit=crop&q=85',
    thumbs: {
      large: 'https://images.unsplash.com/photo-1519608487953-e999c86e7455?w=600&auto=format&fit=crop&q=80',
      original: 'https://images.unsplash.com/photo-1519608487953-e999c86e7455?w=600&auto=format&fit=crop&q=80',
      small: 'https://images.unsplash.com/photo-1519608487953-e999c86e7455?w=400&auto=format&fit=crop&q=75',
    },
  },
  {
    id: 'fallback-3',
    url: 'https://unsplash.com/photos/1470071459604',
    short_url: 'https://unsplash.com',
    views: 15200,
    favorites: 1120,
    source: '',
    purity: 'sfw',
    category: 'general',
    dimension_x: 1080,
    dimension_y: 1920,
    resolution: '1080x1920',
    ratio: '0.56',
    file_size: 1780000,
    file_type: 'image/jpeg',
    created_at: '2026-01-03 00:00:00',
    colors: ['#10b981', '#065f46', '#1f2937'],
    path: 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=1080&auto=format&fit=crop&q=85',
    thumbs: {
      large: 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=600&auto=format&fit=crop&q=80',
      original: 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=600&auto=format&fit=crop&q=80',
      small: 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=400&auto=format&fit=crop&q=75',
    },
  },
  {
    id: 'fallback-4',
    url: 'https://unsplash.com/photos/1451187580459',
    short_url: 'https://unsplash.com',
    views: 18400,
    favorites: 1450,
    source: '',
    purity: 'sfw',
    category: 'general',
    dimension_x: 1080,
    dimension_y: 1920,
    resolution: '1080x1920',
    ratio: '0.56',
    file_size: 1540000,
    file_type: 'image/jpeg',
    created_at: '2026-01-04 00:00:00',
    colors: ['#0284c7', '#1e3a8a', '#020617'],
    path: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=1080&auto=format&fit=crop&q=85',
    thumbs: {
      large: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=600&auto=format&fit=crop&q=80',
      original: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=600&auto=format&fit=crop&q=80',
      small: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=400&auto=format&fit=crop&q=75',
    },
  },
];

const safeGetItem = async (key: string): Promise<string | null> => {
  if (!isClient) return null;
  try {
    return await AsyncStorage.getItem(key);
  } catch (error) {
    console.error(`Failed to read ${key} from storage:`, error);
    return null;
  }
};

const safeSetItem = async (key: string, value: string): Promise<void> => {
  if (!isClient) return;
  try {
    await AsyncStorage.setItem(key, value);
  } catch (error) {
    console.error(`Failed to write ${key} to storage:`, error);
  }
};

class WallhavenAPI {
  private baseURL = 'https://wallhaven.cc/api/v1';
  private apiKey?: string;
  private highQualityMode: boolean = false;

  // In-memory cache to prevent hitting rate-limits on hot reloads
  private cache = new Map<string, { data: WallhavenSearchResponse; timestamp: number }>();
  private CACHE_TTL = 3 * 60 * 1000; // 3 minutes cache lifetime

  constructor(apiKey?: string) {
    this.apiKey = apiKey;
    if (isClient) {
      this.loadSettings();
    }
  }

  private async loadSettings() {
    if (!isClient) return;
    try {
      const highQualitySetting = await safeGetItem('highQualityThumbs');
      this.highQualityMode = highQualitySetting === 'true';
    } catch (error) {
      console.error('Failed to load API settings:', error);
      this.highQualityMode = false;
    }
  }

  setHighQualityMode(enabled: boolean) {
    this.highQualityMode = enabled;
    safeSetItem('highQualityThumbs', enabled ? 'true' : 'false');
    return this;
  }

  isHighQualityMode(): boolean {
    return this.highQualityMode;
  }

  setApiKey(apiKey: string) {
    this.apiKey = apiKey;
    return this;
  }

  hasApiKey(): boolean {
    return !!this.apiKey && this.apiKey.trim() !== '';
  }

  clearCache(): void {
    this.cache.clear();
  }

  private buildUrl(endpoint: string, params: Record<string, any> = {}): string {
    const combinedParams = this.apiKey ? { ...params, apikey: this.apiKey } : params;
    const queryParams = new URLSearchParams();

    Object.entries(combinedParams).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        queryParams.append(key, String(value));
      }
    });

    const queryString = queryParams.toString();
    return `${this.baseURL}${endpoint}${queryString ? `?${queryString}` : ''}`;
  }

  private async fetchJson<T = any>(targetUrl: string): Promise<T> {
    // Native Android & iOS call Wallhaven directly with zero proxy overhead
    if (!isWeb) {
      const response = await axios.get<T>(targetUrl, { timeout: 15000 });
      return response.data;
    }

    // Web preview routes through CORS proxies to avoid browser preflight blocks
    let lastError: unknown;
    for (const buildProxyUrl of WEB_CORS_PROXIES) {
      try {
        const response = await axios.get<T>(buildProxyUrl(targetUrl), { timeout: 10000 });
        if (response.data) {
          return response.data;
        }
      } catch (err) {
        lastError = err;
      }
    }

    throw lastError || new Error('All web CORS proxies failed');
  }

  private processWallpaperData(
    data: WallpaperPreview | WallpaperPreview[]
  ): WallpaperPreview | WallpaperPreview[] {
    if (this.highQualityMode) {
      if (Array.isArray(data)) {
        return data.map((wallpaper) => ({
          ...wallpaper,
          thumbs: {
            ...wallpaper.thumbs,
            small: wallpaper.thumbs.large,
          },
        }));
      } else {
        return {
          ...data,
          thumbs: {
            ...data.thumbs,
            small: data.thumbs.large,
          },
        };
      }
    }
    return data;
  }

  async search(params: SearchParams = {}): Promise<WallhavenSearchResponse> {
    const queryParams: SearchParams = {
      ...params,
      categories: params.categories || '111',
      purity: '100', // SFW only
      ratios: params.ratios || DEFAULT_PORTRAIT_RATIOS,
    };

    const cacheKey = JSON.stringify(queryParams);
    const cachedEntry = this.cache.get(cacheKey);

    if (cachedEntry && Date.now() - cachedEntry.timestamp < this.CACHE_TTL) {
      return cachedEntry.data;
    }

    try {
      const url = this.buildUrl('/search', queryParams);
      const rawResponse = await this.fetchJson<WallhavenSearchResponse>(url);

      const processedData = this.processWallpaperData(
        rawResponse.data || []
      ) as WallpaperPreview[];

      // Filter out any non-SFW content as an extra safeguard
      const sfwOnlyData = processedData.filter((wp) => wp.purity === 'sfw');

      const result: WallhavenSearchResponse = {
        ...rawResponse,
        data: sfwOnlyData,
      };

      this.cache.set(cacheKey, { data: result, timestamp: Date.now() });
      return result;
    } catch (error) {
      console.error('Wallhaven API Error:', error);

      if (cachedEntry) {
        console.warn('Returning cached fallback response due to API error.');
        return cachedEntry.data;
      }

      if (isWeb) {
        return {
          data: WEB_FALLBACK_WALLPAPERS,
          meta: {
            current_page: 1,
            last_page: 1,
            per_page: WEB_FALLBACK_WALLPAPERS.length,
            total: WEB_FALLBACK_WALLPAPERS.length,
            query: null,
            seed: null,
          },
        };
      }

      return {
        data: [],
        meta: {
          current_page: 1,
          last_page: 1,
          per_page: 25,
          total: 0,
          query: null,
          seed: null,
        },
      };
    }
  }

  async getWallpaper(id: string): Promise<WallpaperPreview | null> {
    if (isWeb && id.startsWith('fallback-')) {
      return WEB_FALLBACK_WALLPAPERS.find((w) => w.id === id) || WEB_FALLBACK_WALLPAPERS[0];
    }

    try {
      const url = this.buildUrl(`/w/${id}`);
      const rawResponse = await this.fetchJson<{ data: WallpaperPreview }>(url);
      const wallpaper = this.processWallpaperData(rawResponse.data) as WallpaperPreview;

      if (wallpaper.purity !== 'sfw') {
        return null;
      }

      return wallpaper;
    } catch (error) {
      console.error('Failed to get wallpaper details:', error);
      return null;
    }
  }

  async getTag(id: number): Promise<Tag | null> {
    try {
      const url = this.buildUrl(`/tag/${id}`);
      const rawResponse = await this.fetchJson<{ data: Tag }>(url);
      return rawResponse.data;
    } catch (error) {
      console.error('Failed to get tag details:', error);
      return null;
    }
  }

  async getLatest(page = 1, ratios?: string): Promise<WallhavenSearchResponse> {
    return this.search({
      page,
      ratios,
      sorting: 'date_added',
      order: 'desc',
    });
  }

  async getToplist(
    page = 1,
    range: SearchParams['topRange'] = '1M',
    ratios?: string
  ): Promise<WallhavenSearchResponse> {
    return this.search({
      page,
      ratios,
      sorting: 'toplist',
      topRange: range,
    });
  }

  async getRandomWallpapers(
    page = 1,
    seed?: string,
    ratios?: string
  ): Promise<WallhavenSearchResponse> {
    return this.search({
      page,
      ratios,
      sorting: 'random',
      seed,
    });
  }

  async getUserSettings(): Promise<UserSettings> {
    if (!this.apiKey) {
      throw new Error('API key is required for this operation');
    }

    try {
      const url = this.buildUrl('/settings');
      const data = await this.fetchJson<UserSettings>(url);

      if (!data) {
        throw new Error('Failed to fetch user settings');
      }
      return data;
    } catch (error) {
      console.error('Error fetching user settings:', error);
      throw error;
    }
  }

  async validateApiKey(apiKey: string): Promise<boolean> {
    const originalKey = this.apiKey;
    this.apiKey = apiKey;

    try {
      await this.getUserSettings();
      return true;
    } catch (error) {
      console.error('API key validation failed:', error);
      return false;
    } finally {
      this.apiKey = originalKey;
    }
  }

  async getUserCollections(username?: string): Promise<any | null> {
    try {
      const endpoint = username ? `/collections/${username}` : '/collections';
      const url = this.buildUrl(endpoint);
      const rawResponse = await this.fetchJson<{ data: any }>(url);
      return rawResponse.data;
    } catch (error) {
      console.error('Failed to get collections:', error);
      return null;
    }
  }

  async getCollectionWallpapers(
    username: string,
    collectionId: number
  ): Promise<WallhavenSearchResponse | null> {
    try {
      const endpoint = `/collections/${username}/${collectionId}`;
      const url = this.buildUrl(endpoint);
      const rawResponse = await this.fetchJson<WallhavenSearchResponse>(url);

      if (rawResponse.data) {
        const processedData = this.processWallpaperData(rawResponse.data) as WallpaperPreview[];
        const sfwOnlyData = processedData.filter((wp) => wp.purity === 'sfw');

        return {
          ...rawResponse,
          data: sfwOnlyData,
        };
      }

      return rawResponse;
    } catch (error) {
      console.error('Failed to get collection wallpapers:', error);
      return null;
    }
  }
}

export const wallhavenAPI = new WallhavenAPI();

export function setWallhavenApiKey(apiKey: string) {
  return wallhavenAPI.setApiKey(apiKey);
}

export function setHighQualityMode(enabled: boolean) {
  return wallhavenAPI.setHighQualityMode(enabled);
}