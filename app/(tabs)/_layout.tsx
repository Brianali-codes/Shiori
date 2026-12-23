import { Tabs } from 'expo-router';
import React, { useState, useRef } from 'react';
import {
  View,
  StyleSheet,
  Text,
  TouchableOpacity,
  Animated,
  Platform,
} from 'react-native';
import { BottomTabBar } from '@react-navigation/bottom-tabs';
import { Home, LocationDiscover, Setting, Shuffle } from 'iconsax-react-nativejs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { BlurView } from 'expo-blur';
import { useTranslation } from 'react-i18next';
import { HapticTab } from '@/components/HapticTab';
import TabBarBackground from '@/components/ui/TabBarBackground';
import { ShuffleModal } from '@/components/ShuffleModal';
import { FontSizes } from '@/constants/FontSizes';
import { useThemeContext } from '@/contexts/ThemeContext';

const DOCK_HEIGHT = 56;
const DOCK_RADIUS = DOCK_HEIGHT / 2;

function TabBar() {
  const { isDark, isAmoled } = useThemeContext();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  const [shuffleVisible, setShuffleVisible] = useState(false);
  const shuffleScale = useRef(new Animated.Value(1)).current;

  const isDarkMode = isDark || isAmoled;
  const activeTint = isDarkMode ? '#FFFFFF' : '#000000';

  const getTabBarBackground = () => {
    if (isAmoled) return 'rgba(0, 0, 0, 0.85)';
    if (isDark) return 'rgba(18, 18, 18, 0.82)';
    return 'rgba(255, 255, 255, 0.82)';
  };

  const getGlassBorderColor = () => {
    if (isDarkMode) return 'rgba(255, 255, 255, 0.14)';
    return 'rgba(0, 0, 0, 0.08)';
  };

  const getActivePillColor = () => {
    if (isDarkMode) return 'rgba(255, 255, 255, 0.16)';
    return 'rgba(0, 0, 0, 0.08)';
  };

  const handleOpenShuffle = () => {
    shuffleScale.setValue(0.88);
    Animated.spring(shuffleScale, {
      toValue: 1,
      friction: 4,
      tension: 130,
      useNativeDriver: true,
    }).start();
    setShuffleVisible(true);
  };

  return (
    <>
      <Tabs
        tabBar={(props) => (
          <View
            style={[
              styles.dockOuter,
              { bottom: Math.max(insets.bottom + 8, 18) },
            ]}
            pointerEvents="box-none"
          >
            <View style={styles.dockRow} pointerEvents="box-none">
              {/* Compact Left Grouped 3-Tab Pill */}
              <View
                style={[
                  styles.tabPillShadow,
                  { shadowOpacity: isDarkMode ? 0.45 : 0.12 },
                ]}
              >
                <BottomTabBar
                  {...props}
                  safeAreaInsets={{ top: 0, right: 0, bottom: 0, left: 0 }}
                />
              </View>

              {/* Detached Circular Shuffle Button (exact same height) */}
              <Animated.View
                style={[
                  styles.shuffleShadow,
                  {
                    shadowOpacity: isDarkMode ? 0.45 : 0.12,
                    transform: [{ scale: shuffleScale }],
                  },
                ]}
              >
                <TouchableOpacity
                  style={[
                    styles.shuffleCircle,
                    {
                      backgroundColor: getTabBarBackground(),
                      borderColor: getGlassBorderColor(),
                    },
                  ]}
                  onPress={handleOpenShuffle}
                  disabled={shuffleVisible}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel={t('home.shuffle.button', { defaultValue: 'Shuffle' })}
                >
                  {Platform.OS === 'ios' ? (
                    <BlurView
                      intensity={35}
                      tint={isDarkMode ? 'dark' : 'light'}
                      style={styles.shuffleInner}
                    >
                      <Shuffle size={20} color={activeTint} variant="Outline" />
                    </BlurView>
                  ) : (
                    <View style={styles.shuffleInner}>
                      <Shuffle size={20} color={activeTint} variant="Outline" />
                    </View>
                  )}
                </TouchableOpacity>
              </Animated.View>
            </View>
          </View>
        )}
        screenOptions={{
          tabBarActiveTintColor: activeTint,
          tabBarInactiveTintColor: isDarkMode
            ? 'rgba(255, 255, 255, 0.5)'
            : 'rgba(0, 0, 0, 0.4)',
          headerShown: false,
          tabBarButton: HapticTab,
          tabBarBackground: TabBarBackground,
          tabBarShowLabel: false,
          tabBarItemStyle: {
            height: DOCK_HEIGHT,
            justifyContent: 'center',
            alignItems: 'center',
            paddingVertical: 0,
          },
          tabBarIconStyle: {
            width: '100%',
            height: '100%',
            justifyContent: 'center',
            alignItems: 'center',
          },
          tabBarStyle: {
            position: 'relative',
            left: 'auto',
            right: 'auto',
            bottom: 'auto',
            width: '100%',
            height: DOCK_HEIGHT,
            borderRadius: DOCK_RADIUS,
            backgroundColor: getTabBarBackground(),
            borderWidth: 1,
            borderTopWidth: 1,
            borderColor: getGlassBorderColor(),
            elevation: 12,
            paddingTop: 0,
            paddingBottom: 0,
            paddingHorizontal: 6,
            overflow: 'hidden',
          },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: t('tabs.home'),
            tabBarIcon: ({ color, focused }) => (
              <View
                style={[
                  styles.tabItem,
                  focused && { backgroundColor: getActivePillColor() },
                ]}
              >
                <Home size={18} color={color} variant={focused ? 'Bold' : 'Broken'} />
                {focused && (
                  <Text style={[styles.tabLabel, { color }]} numberOfLines={1}>
                    {t('tabs.home')}
                  </Text>
                )}
              </View>
            ),
          }}
        />
        <Tabs.Screen
          name="explore"
          options={{
            title: t('tabs.explore'),
            tabBarIcon: ({ color, focused }) => (
              <View
                style={[
                  styles.tabItem,
                  focused && { backgroundColor: getActivePillColor() },
                ]}
              >
                <LocationDiscover size={18} color={color} variant={focused ? 'Bold' : 'Broken'} />
                {focused && (
                  <Text style={[styles.tabLabel, { color }]} numberOfLines={1}>
                    {t('tabs.explore')}
                  </Text>
                )}
              </View>
            ),
          }}
        />
        <Tabs.Screen
          name="settings"
          options={{
            title: t('tabs.settings'),
            tabBarIcon: ({ color, focused }) => (
              <View
                style={[
                  styles.tabItem,
                  focused && { backgroundColor: getActivePillColor() },
                ]}
              >
                <Setting size={18} color={color} variant={focused ? 'Bold' : 'Broken'} />
                {focused && (
                  <Text style={[styles.tabLabel, { color }]} numberOfLines={1}>
                    {t('tabs.settings')}
                  </Text>
                )}
              </View>
            ),
          }}
        />

        <Tabs.Screen name="favorites" options={{ href: null, headerShown: false }} />
        <Tabs.Screen name="bug-report" options={{ href: null, headerShown: false }} />
      </Tabs>

      <ShuffleModal
        visible={shuffleVisible}
        onClose={() => setShuffleVisible(false)}
      />
    </>
  );
}

export default function TabLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <TabBar />
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  dockOuter: {
    position: 'absolute',
    left: 0,
    right: 0,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  tabPillShadow: {
    width: 228,
    height: DOCK_HEIGHT,
    borderRadius: DOCK_RADIUS,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 16,
  },
  shuffleShadow: {
    width: DOCK_HEIGHT,
    height: DOCK_HEIGHT,
    borderRadius: DOCK_RADIUS,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 16,
  },
  shuffleCircle: {
    width: DOCK_HEIGHT,
    height: DOCK_HEIGHT,
    borderRadius: DOCK_RADIUS,
    borderWidth: 1,
    overflow: 'hidden',
    elevation: 12,
  },
  shuffleInner: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 42,
    paddingHorizontal: 11,
    borderRadius: 21,
    gap: 5,
  },
  tabLabel: {
    fontSize: Math.min(FontSizes.tabLabel || 11, 11),
    fontFamily: 'Montserrat_600SemiBold',
    textAlign: 'center',
  },
});