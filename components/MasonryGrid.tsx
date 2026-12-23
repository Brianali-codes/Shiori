import React, { memo, useMemo, useRef, useEffect } from 'react';
import {
  StyleSheet,
  View,
  TouchableOpacity,
  Animated,
  useWindowDimensions,
} from 'react-native';
import { Text } from 'react-native-paper';
import { LinearGradient } from 'expo-linear-gradient';
import { WallpaperPreview } from '@/app/services/wallhaven';

interface PlacedItem<T> {
  item: T;
  height: number;
  index: number;
}

interface MasonryGridProps {
  data: WallpaperPreview[];
  onPressItem: (id: string) => void;
  renderTopRight?: (item: WallpaperPreview) => React.ReactNode;
  horizontalPadding?: number;
  gap?: number;
  surfaceBg: string;
  subtleBorder: string;
}

interface MasonrySkeletonProps {
  isLight: boolean;
  horizontalPadding?: number;
  gap?: number;
  count?: number;
}

/**
 * Deterministic 32-bit FNV-1a hash so every wallpaper ID always
 * receives the exact same editorial height variance across renders.
 */
function hashId(id: string): number {
  let hash = 2166136261;
  for (let i = 0; i < id.length; i++) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 4294967295;
}

function getColumnCount(screenWidth: number): number {
  if (screenWidth >= 960) return 4;
  if (screenWidth >= 600) return 3;
  return 2;
}

/**
 * Computes a natural, visually rhythmic card height.
 * Respects real aspect ratios while blending deterministic editorial slots
 * so uniform 9:16 mobile batches still form a true staggered masonry grid.
 */
function computeCardHeight(item: WallpaperPreview, columnWidth: number): number {
  let w = item.dimension_x;
  let h = item.dimension_y;

  if ((!w || !h) && item.resolution) {
    const parts = item.resolution.split('x').map(Number);
    w = parts[0];
    h = parts[1];
  }

  const naturalRatio = w && h ? h / w : 1.5;
  const u = hashId(String(item.id));

  let targetRatio: number;
  if (naturalRatio < 0.95) {
    // Landscape image: keep compact so cover-crop never feels overly narrow
    targetRatio = Math.max(0.82, Math.min(1.08, naturalRatio + 0.14 + u * 0.12));
  } else {
    // Portrait / square image: blend true ratio with curated editorial slots
    const portraitSlots = [1.14, 1.32, 1.52, 1.72];
    const slot = portraitSlots[Math.floor(u * portraitSlots.length) % portraitSlots.length];
    const clampedNatural = Math.max(1.08, Math.min(1.82, naturalRatio));
    targetRatio = clampedNatural * 0.45 + slot * 0.55;
  }

  return Math.round(columnWidth * targetRatio);
}

/**
 * Append-stable Windowed LPT Masonry Distributor:
 * - Processes items in fixed windows of `columnCount` so appending new pages
 *   NEVER alters the column placement of earlier items.
 * - Within each window, pairs tallest incoming items with shortest columns
 *   (and allows double-filling a severely lagging column) to minimize bottom imbalance.
 */
function distributeMasonryItems(
  items: WallpaperPreview[],
  columnCount: number,
  columnWidth: number,
  gap: number
): PlacedItem<WallpaperPreview>[][] {
  const columns: PlacedItem<WallpaperPreview>[][] = Array.from({ length: columnCount }, () => []);
  const colHeights = new Array<number>(columnCount).fill(0);

  for (let start = 0; start < items.length; start += columnCount) {
    const windowItems = items.slice(start, start + columnCount).map((item, offset) => ({
      item,
      height: computeCardHeight(item, columnWidth),
      index: start + offset,
    }));

    // Fast exact optimizer for 2-column mobile layout
    if (columnCount === 2 && windowItems.length === 2) {
      const [a, b] = windowItems;
      const h0 = colHeights[0];
      const h1 = colHeights[1];

      const keepOrderDiff = Math.abs(h0 + a.height - (h1 + b.height));
      const swapOrderDiff = Math.abs(h0 + b.height - (h1 + a.height));
      const bothIn0Diff = Math.abs(h0 + a.height + gap + b.height - h1);
      const bothIn1Diff = Math.abs(h0 - (h1 + a.height + gap + b.height));

      // Small 4px bias keeps natural left-to-right reading order on near-ties
      const bestOneEach = keepOrderDiff <= swapOrderDiff + 4 ? 'keep' : 'swap';
      const bestOneEachDiff = bestOneEach === 'keep' ? keepOrderDiff : swapOrderDiff;

      // Only double-fill a column if it improves balance substantially (> 36px)
      if (bothIn0Diff + 36 < bestOneEachDiff && bothIn0Diff <= bothIn1Diff) {
        columns[0].push(a, b);
        colHeights[0] += a.height + gap + b.height + gap;
      } else if (bothIn1Diff + 36 < bestOneEachDiff) {
        columns[1].push(a, b);
        colHeights[1] += a.height + gap + b.height + gap;
      } else if (bestOneEach === 'keep') {
        columns[0].push(a);
        columns[1].push(b);
        colHeights[0] += a.height + gap;
        colHeights[1] += b.height + gap;
      } else {
        columns[1].push(a);
        columns[0].push(b);
        colHeights[1] += a.height + gap;
        colHeights[0] += b.height + gap;
      }
      continue;
    }

    // General K-column LPT balancing for tablets, desktop web, and final partial windows
    const sortedWindow = [...windowItems].sort((x, y) => y.height - x.height);
    for (const entry of sortedWindow) {
      let targetCol = 0;
      let minHeight = colHeights[0];
      for (let c = 1; c < columnCount; c++) {
        if (colHeights[c] < minHeight) {
          minHeight = colHeights[c];
          targetCol = c;
        }
      }
      columns[targetCol].push(entry);
      colHeights[targetCol] += entry.height + gap;
    }
  }

  return columns;
}

const MasonryCard = memo(
  ({
    item,
    height,
    width,
    gap,
    surfaceBg,
    subtleBorder,
    onPress,
    renderTopRight,
  }: {
    item: WallpaperPreview;
    height: number;
    width: number;
    gap: number;
    surfaceBg: string;
    subtleBorder: string;
    onPress: (id: string) => void;
    renderTopRight?: (item: WallpaperPreview) => React.ReactNode;
  }) => {
    const fadeAnim = useRef(new Animated.Value(0)).current;

    const handleLoad = () => {
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 240,
        useNativeDriver: true,
      }).start();
    };

    const placeholderTint = item.colors?.[0] ? `${item.colors[0]}33` : surfaceBg;

    return (
      <TouchableOpacity
        style={[
          styles.card,
          {
            width,
            height,
            marginBottom: gap,
            backgroundColor: placeholderTint,
            borderColor: subtleBorder,
          },
        ]}
        onPress={() => onPress(item.id)}
        activeOpacity={0.88}
      >
        <Animated.Image
          source={{ uri: item.thumbs?.large || item.thumbs?.small || item.path }}
          style={[styles.cardImage, { opacity: fadeAnim }]}
          resizeMode="cover"
          onLoad={handleLoad}
        />

        {renderTopRight ? (
          <View style={styles.topRightSlot} pointerEvents="box-none">
            {renderTopRight(item)}
          </View>
        ) : null}

        <LinearGradient colors={['transparent', 'rgba(0,0,0,0.82)']} style={styles.cardGradient}>
          <View style={styles.cardFooterRow}>
            <View style={styles.badgeContainer}>
              <Text style={styles.badgeText}>{item.resolution}</Text>
            </View>

            {item.colors && item.colors.length > 0 && (
              <View style={styles.paletteRow}>
                {item.colors.slice(0, 3).map((hex, idx) => (
                  <View
                    key={`${item.id}-c-${idx}`}
                    style={[styles.paletteDot, { backgroundColor: hex }]}
                  />
                ))}
              </View>
            )}
          </View>
        </LinearGradient>
      </TouchableOpacity>
    );
  },
  (prev, next) =>
    prev.item.id === next.item.id &&
    prev.height === next.height &&
    prev.width === next.width &&
    prev.surfaceBg === next.surfaceBg &&
    prev.subtleBorder === next.subtleBorder &&
    prev.onPress === next.onPress &&
    prev.renderTopRight === next.renderTopRight
);

export const MasonryGrid: React.FC<MasonryGridProps> = memo(
  ({
    data,
    onPressItem,
    renderTopRight,
    horizontalPadding = 16,
    gap = 12,
    surfaceBg,
    subtleBorder,
  }) => {
    const { width: screenWidth } = useWindowDimensions();
    const columnCount = getColumnCount(screenWidth);
    const columnWidth = (screenWidth - horizontalPadding * 2 - gap * (columnCount - 1)) / columnCount;

    const columns = useMemo(
      () => distributeMasonryItems(data, columnCount, columnWidth, gap),
      [data, columnCount, columnWidth, gap]
    );

    return (
      <View style={[styles.container, { paddingHorizontal: horizontalPadding, gap }]}>
        {columns.map((colItems, colIdx) => (
          <View key={`masonry-col-${colIdx}`} style={{ width: columnWidth }}>
            {colItems.map(({ item, height }) => (
              <MasonryCard
                key={item.id}
                item={item}
                height={height}
                width={columnWidth}
                gap={gap}
                surfaceBg={surfaceBg}
                subtleBorder={subtleBorder}
                onPress={onPressItem}
                renderTopRight={renderTopRight}
              />
            ))}
          </View>
        ))}
      </View>
    );
  }
);

export const MasonrySkeleton: React.FC<MasonrySkeletonProps> = ({
  isLight,
  horizontalPadding = 16,
  gap = 12,
  count = 6,
}) => {
  const { width: screenWidth } = useWindowDimensions();
  const columnCount = getColumnCount(screenWidth);
  const columnWidth = (screenWidth - horizontalPadding * 2 - gap * (columnCount - 1)) / columnCount;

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

  const ratios = [1.58, 1.2, 1.32, 1.66, 1.44, 1.24, 1.5, 1.28];
  const skeletonColumns: number[][] = Array.from({ length: columnCount }, () => []);
  for (let i = 0; i < count; i++) {
    skeletonColumns[i % columnCount].push(Math.round(columnWidth * ratios[i % ratios.length]));
  }

  return (
    <View style={[styles.container, { paddingHorizontal: horizontalPadding, gap }]}>
      {skeletonColumns.map((heights, colIdx) => (
        <View key={`sk-col-${colIdx}`} style={{ width: columnWidth }}>
          {heights.map((h, idx) => (
            <Animated.View
              key={`sk-${colIdx}-${idx}`}
              style={{
                width: columnWidth,
                height: h,
                borderRadius: 20,
                marginBottom: gap,
                opacity,
                backgroundColor: isLight ? 'rgba(0, 0, 0, 0.08)' : 'rgba(255, 255, 255, 0.1)',
              }}
            />
          ))}
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  card: {
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
  },
  cardImage: {
    width: '100%',
    height: '100%',
  },
  topRightSlot: {
    position: 'absolute',
    top: 10,
    right: 10,
    zIndex: 2,
  },
  cardGradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 60,
    justifyContent: 'flex-end',
    padding: 9,
  },
  cardFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  badgeContainer: {
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontFamily: 'Montserrat_600SemiBold',
  },
  paletteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  paletteDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.45)',
  },
});