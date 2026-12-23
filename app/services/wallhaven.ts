import axios from 'axios';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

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
  category: string;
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
  categories?: string;
  purity?: '100';
  sorting?: 'date_added' | 'relevance' | 'random' | 'views' | 'favorites' | 'toplist';
  order?: 'desc' | 'asc';
  topRange?: '1d' | '3d' | '1w' | '1M' | '3M' | '6M' | '1y';
  atleast?: string;
  resolutions?: string;
  ratios?: string;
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

const DEFAULT_PORTRAIT_RATIOS = '9x16,10x16,9x18';

// Public CORS proxies used on web only
const CORS_PROXIES = [
  'https://corsproxy.io/?',
  'https://api.allorigins.win/raw?url=',
  'https://api.codetabs.com/v1/proxy?quest=',
];

// Web-only fallback wallpapers when all CORS proxies fail
const WEB_FALLBACK_WALLPAPERS: WallpaperPreview[] = [
  {
    id: 'web-fallback-1',
    url: 'https://wallhaven.cc',
    short_url: 'https://whvn.cc/fallback1',
    views: 1240,
    favorites: 320,
    source: 'Web Fallback',
    purity: 'sfw',
    category: 'general',
    dimension_x: 1080,
    dimension_y: 1920,
    resolution: '1080x1920',
    ratio: '0.56',
    file_size: 420000,
    file_type: 'image/jpeg',
    created_at: new Date().toISOString(),
    colors: ['#1a1a2e', '#16213e', '#0f3460'],
    path: 'https://picsum.photos/id/1018/1080/1920',
    thumbs: {
      large: 'https://picsum.photos/id/1018/600/900',
      original: 'https://picsum.photos/id/1018/1080/1920',
      small: 'https://picsum.photos/id/1018/300/450',
    },
  },
  {
    id: 'web-fallback-2',
    url: 'https://wallhaven.cc',
    short_url: 'https://whvn.cc/fallback2',
    views: 980,
    favorites: 215,
    source: 'Web Fallback',
    purity: 'sfw',
    category: 'general',
    dimension_x: 1080,
    dimension_y: 1920,
    resolution: '1080x1920',
    ratio: '0.56',
    file_size: 380000,
    file_type: 'image/jpeg',
    created_at: new Date().toISOString(),
    colors: ['#2b2d42', '#8d99ae', '#edf2f4'],
    path: 'https://picsum.photos/id/1015/1080/1920',
    thumbs: {
      large: 'https://picsum.photos/id/1015/600/900',
      original: 'https://picsum.photos/id/1015/1080/1920',
      small: 'https://picsum.photos/id/1015/300/450',
    },
  },
  {
    id: 'web-fallback-3',
    url: 'https://wallhaven.cc',
    short_url: 'https://whvn.cc/fallback3',
    views: 2150,
    favorites: 540,
    source: 'Web Fallback',
    purity: 'sfw',
    category: 'anime',
    dimension_x: 1080,
    dimension_y: 1920,
    resolution: '1080x1920',
    ratio: '0.56',
    file_size: 510000,
    file_type: 'image/jpeg',
    created_at: new Date().toISOString(),
    colors: ['#264653', '#2a9d8f', '#e9c46a'],
    path: 'https://picsum.photos/id/1019/1080/1920',
    thumbs: {
      large: 'https://picsum.photos/id/1019/600/900',
      original: 'https://picsum.photos/id/1019/1080/1920',
      small: 'https://picsum.photos/id/1019/300/450',
    },
  },
  {
    id: 'web-fallback-4',
    url: 'https://wallhaven.cc',
    short_url: 'https://whvn.cc/fallback4',
    views: 1640,
    favorites: 410,
    source: 'Web Fallback',
    purity: 'sfw',
    category: 'general',
    dimension_x: 1080,
    dimension_y: 1920,
    resolution: '1080x1920',
    ratio: '0.56',
    file_size: 460000,
    file_type: 'image/jpeg',
    created_at: new Date().toISOString(),
    colors: ['#0b090a', '#660708', '#ba181b'],
    path: 'https://picsum.photos/id/1022/1080/1920',
    thumbs: {
      large: 'https://picsum.photos/id/1022/600/900',
      original: 'https://picsum.photos/id/1022/1080/1920',
      small: 'https://picsum.photos/id/1022/300/450',
    },
  },
  {
    id: 'web-fallback-5',
    url: 'https://wallhaven.cc',
    short_url: 'https://whvn.cc/fallback5',
    views: 3100,
    favorites: 890,
    source: 'Web Fallback',
    purity: 'sfw',
    category: 'people',
    dimension_x: 1080,
    dimension_y: 1920,
    resolution: '1080x1920',
    ratio: '0.56',
    file_size: 530000,
    file_type: 'image/jpeg',
    created_at: new Date().toISOString(),
    colors: ['#14213d', '#fca311', '#e5e5e5'],
    path: 'https://picsum.photos/id/1036/1080/1920',
    thumbs: {
      large: 'https://picsum.photos/id/1036/600/900',
      original: 'https://picsum.photos/id/1036/1080/1920',
      small: 'https://picsum.photos/id/1036/300/450',
    },
  },
  {
    id: 'web-fallback-6',
    url: 'https://wallhaven.cc',
    short_url: 'https://whvn.cc/fallback6',
    views: 1890,
    favorites: 470,
    source: 'Web Fallback',
    purity: 'sfw',
    category: 'general',
    dimension_x: 1080,
    dimension_y: 1920,
    resolution: '1080x1920',
    ratio: '0.56',
    file_size: 495000,
    file_type: 'image/jpeg',
    created_at: new Date().toISOString(),
    colors: ['#1d3557', '#457b9d', '#a8dadc'],
    path: 'https://picsum.photos/id/1039/1080/1920',
    thumbs: {
      large: 'https://picsum.photos/id/1039/600/900',
      original: 'https://picsum.photos/id/1039/1080/1920',
      small: 'https://picsum.photos/id/1039/300/450',
    },
  },
];

const isClient = typeof window !== 'undefined';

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
  private currentProxyIndex = 0;

  private cache = new Map<string, { data: WallhavenSearchResponse; timestamp: number }>();
  private CACHE_TTL = 3 * 60 * 1000;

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

  /**
   * Native (Android/iOS): direct Wallhaven request.
   * Web: routes through CORS proxies without preflight headers.
   */
  private async fetchJson(targetUrl: string): Promise<any> {
    if (Platform.OS !== 'web') {
      const response = await axios.get(targetUrl, { timeout: 15000 });
      return response.data;
    }

    let lastError: unknown;
    for (let attempt = 0; attempt < CORS_PROXIES.length; attempt++) {
      const proxyIndex = (this.currentProxyIndex + attempt) % CORS_PROXIES.length;
      const proxiedUrl = `${CORS_PROXIES[proxyIndex]}${encodeURIComponent(targetUrl)}`;

      try {
        const response = await axios.get(proxiedUrl, { timeout: 8000 });
        const parsed = typeof response.data === 'string' ? JSON.parse(response.data) : response.data;
        if (parsed && typeof parsed === 'object') {
          this.currentProxyIndex = proxyIndex;
          return parsed;
        }
      } catch (err) {
        lastError = err;
      }
    }

    throw lastError || new Error('All web CORS proxies failed');
  }

  private getWebFallbackResponse(page = 1): WallhavenSearchResponse {
    return {
      data: WEB_FALLBACK_WALLPAPERS,
      meta: {
        current_page: page,
        last_page: 1,
        per_page: WEB_FALLBACK_WALLPAPERS.length,
        total: WEB_FALLBACK_WALLPAPERS.length,
        query: null,
        seed: null,
      },
    };
  }

  private processWallpaperData(data: WallpaperPreview | WallpaperPreview[]): WallpaperPreview | WallpaperPreview[] {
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
    const cacheKey = JSON.stringify(params);
    const cachedEntry = this.cache.get(cacheKey);

    if (cachedEntry && Date.now() - cachedEntry.timestamp < this.CACHE_TTL) {
      return cachedEntry.data;
    }

    try {
      const queryParams = {
        ...params,
        categories: params.categories || '111',
        purity: '100',
        ratios: params.ratios || DEFAULT_PORTRAIT_RATIOS,
      };

      const url = this.buildUrl('/search', queryParams);
      const data = await this.fetchJson(url);

      const processedData = this.processWallpaperData(data.data || []) as WallpaperPreview[];
      const sfwOnlyData = processedData.filter((wp) => wp.purity === 'sfw');

      const result: WallhavenSearchResponse = {
        ...data,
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

      if (Platform.OS === 'web') {
        return this.getWebFallbackResponse(params.page || 1);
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
    if (Platform.OS === 'web') {
      return WEB_FALLBACK_WALLPAPERS.find((w) => w.id === id) || WEB_FALLBACK_WALLPAPERS[0];
    }

    try {
      const url = this.buildUrl(`/w/${id}`);
      const data = await this.fetchJson(url);

      const wallpaper = this.processWallpaperData(data.data) as WallpaperPreview;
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
      const data = await this.fetchJson(url);
      return data.data;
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

  async getToplist(page = 1, range: SearchParams['topRange'] = '1M', ratios?: string): Promise<WallhavenSearchResponse> {
    return this.search({
      page,
      ratios,
      sorting: 'toplist',
      topRange: range,
    });
  }

  async getRandomWallpapers(page = 1, seed?: string, ratios?: string): Promise<WallhavenSearchResponse> {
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
      const data = await this.fetchJson(url);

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
      const data = await this.fetchJson(url);
      return data.data;
    } catch (error) {
      console.error('Failed to get collections:', error);
      return null;
    }
  }

  async getCollectionWallpapers(username: string, collectionId: number): Promise<WallhavenSearchResponse | null> {
    try {
      const endpoint = `/collections/${username}/${collectionId}`;
      const url = this.buildUrl(endpoint);
      const data = await this.fetchJson(url);

      if (data.data) {
        const processedData = this.processWallpaperData(data.data) as WallpaperPreview[];
        const sfwOnlyData = processedData.filter((wp) => wp.purity === 'sfw');

        return {
          ...data,
          data: sfwOnlyData,
        };
      }

      return data;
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