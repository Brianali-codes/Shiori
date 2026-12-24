import { DarkTheme, DefaultTheme, ThemeProvider as NavigationThemeProvider } from '@react-navigation/native';
import { PaperProvider, MD3DarkTheme, MD3LightTheme } from 'react-native-paper';
import {
  useFonts,
  Montserrat_400Regular,
  Montserrat_500Medium,
  Montserrat_600SemiBold,
  Montserrat_700Bold,
  Montserrat_800ExtraBold,
} from '@expo-google-fonts/montserrat';
import { FavoritesProvider } from '@/contexts/FavoritesContext';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import 'react-native-reanimated';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider, useThemeContext } from '@/contexts/ThemeContext';
import { FontSizeProvider, useFontSizeContext } from '@/contexts/FontSizeContext';
import { Colors } from '@/constants/Colors';
import { initFontSize } from '@/services/fontSizeService';
import { initAppLanguage } from '@/src/i18n';
import { AnimatedSplash } from '@/components/AnimatedSplash';
import { UpdatePromptModal } from '@/src/components/UpdatePromptModal';

SplashScreen.preventAutoHideAsync().catch(() => {});

const CURRENT_APP_VERSION = '1.0.1';
const ONBOARDING_VERSION_KEY = 'onboardingCompletedForVersion';

function NavigationRoot() {
  const { isDark, isAmoled } = useThemeContext();
  const { fontSizes } = useFontSizeContext();
  const [shouldShowOnboarding, setShouldShowOnboarding] = useState<boolean | null>(null);
  const [splashDone, setSplashDone] = useState(false);

  const [fontsLoaded] = useFonts({
    Montserrat_400Regular,
    Montserrat_500Medium,
    Montserrat_600SemiBold,
    Montserrat_700Bold,
    Montserrat_800ExtraBold,
  });

  const baseFontConfig = {
    fontFamily: 'Montserrat_400Regular',
    fontWeight: 'normal' as const,
    letterSpacing: 0,
  };

  const CustomLightTheme = {
    ...MD3LightTheme,
    fonts: {
      ...MD3LightTheme.fonts,
      displayLarge: { ...baseFontConfig, fontSize: fontSizes.h1 * 1.2, fontFamily: 'Montserrat_800ExtraBold' },
      displayMedium: { ...baseFontConfig, fontSize: fontSizes.h1 * 1.1, fontFamily: 'Montserrat_700Bold' },
      displaySmall: { ...baseFontConfig, fontSize: fontSizes.h1, fontFamily: 'Montserrat_700Bold' },
      headlineLarge: { ...baseFontConfig, fontSize: fontSizes.h1, fontFamily: 'Montserrat_700Bold' },
      headlineMedium: { ...baseFontConfig, fontSize: fontSizes.h2, fontFamily: 'Montserrat_700Bold' },
      headlineSmall: { ...baseFontConfig, fontSize: fontSizes.h3, fontFamily: 'Montserrat_700Bold' },
      titleLarge: { ...baseFontConfig, fontSize: fontSizes.h3, fontFamily: 'Montserrat_600SemiBold' },
      titleMedium: { ...baseFontConfig, fontSize: fontSizes.h4, fontFamily: 'Montserrat_600SemiBold' },
      titleSmall: { ...baseFontConfig, fontSize: fontSizes.bodySmall, fontFamily: 'Montserrat_600SemiBold' },
      bodyLarge: { ...baseFontConfig, fontSize: fontSizes.body, fontFamily: 'Montserrat_400Regular' },
      bodyMedium: { ...baseFontConfig, fontSize: fontSizes.bodySmall, fontFamily: 'Montserrat_400Regular' },
      bodySmall: { ...baseFontConfig, fontSize: fontSizes.caption, fontFamily: 'Montserrat_400Regular' },
      labelLarge: { ...baseFontConfig, fontSize: fontSizes.body, fontFamily: 'Montserrat_500Medium' },
      labelMedium: { ...baseFontConfig, fontSize: fontSizes.bodySmall, fontFamily: 'Montserrat_500Medium' },
      labelSmall: { ...baseFontConfig, fontSize: fontSizes.caption, fontFamily: 'Montserrat_500Medium' },
    },
    colors: {
      ...MD3LightTheme.colors,
      primary: Colors.light.tint,
      primaryContainer: '#E3F5FF',
      secondary: '#0a7ea4',
      background: Colors.light.background,
      surface: Colors.light.background,
      surfaceVariant: '#F1F3F5',
      text: Colors.light.text,
    },
  };

  const CustomDarkTheme = {
    ...MD3DarkTheme,
    fonts: CustomLightTheme.fonts,
    colors: {
      ...MD3DarkTheme.colors,
      primary: Colors.dark.tint,
      primaryContainer: '#193548',
      secondary: '#81D4FA',
      background: Colors.dark.background,
      surface: Colors.dark.background,
      surfaceVariant: '#2C2C2C',
      text: Colors.dark.text,
    },
  };

  const CustomAmoledTheme = {
    ...CustomDarkTheme,
    colors: {
      ...CustomDarkTheme.colors,
      background: '#000000',
      surface: '#000000',
      surfaceVariant: '#121212',
    },
  };

  const paperTheme = isAmoled ? CustomAmoledTheme : isDark ? CustomDarkTheme : CustomLightTheme;
  const navigationTheme = isDark || isAmoled ? DarkTheme : DefaultTheme;

  // Hide native splash as soon as Montserrat is ready so AnimatedSplash takes over seamlessly
  useEffect(() => {
    if (fontsLoaded) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded]);

  useEffect(() => {
    let isMounted = true;

    async function prepare() {
      try {
        await initFontSize();
        await initAppLanguage();

        const forceShowOnboarding = false;
        const completedVersion = await AsyncStorage.getItem(ONBOARDING_VERSION_KEY);

        if (!isMounted) return;

        if (forceShowOnboarding || !completedVersion || completedVersion !== CURRENT_APP_VERSION) {
          setShouldShowOnboarding(true);
          if (forceShowOnboarding) {
            await AsyncStorage.removeItem(ONBOARDING_VERSION_KEY);
          }
        } else {
          setShouldShowOnboarding(false);
        }
      } catch (error) {
        console.error('Failed to initialize:', error);
        if (isMounted) setShouldShowOnboarding(false);
      }
    }

    prepare();
    return () => {
      isMounted = false;
    };
  }, []);

  const completeOnboarding = async () => {
    try {
      await AsyncStorage.setItem(ONBOARDING_VERSION_KEY, CURRENT_APP_VERSION);
      setShouldShowOnboarding(false);
    } catch (error) {
      console.error('Failed to save onboarding status:', error);
    }
  };

  if (!fontsLoaded) return null;

  const isAppReady = fontsLoaded && shouldShowOnboarding !== null;

  return (
    <PaperProvider theme={paperTheme}>
      <NavigationThemeProvider value={navigationTheme}>
        {shouldShowOnboarding !== null && (
          <Stack screenOptions={{ headerShown: false }}>
            {shouldShowOnboarding ? (
              <Stack.Screen
                name="onboarding"
                options={{ gestureEnabled: false }}
                initialParams={{ completeOnboarding }}
              />
            ) : (
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            )}
          </Stack>
        )}

        <UpdatePromptModal enabled={splashDone && shouldShowOnboarding === false} />

        {!splashDone && (
          <AnimatedSplash
            ready={isAppReady}
            isDark={isDark}
            isAmoled={isAmoled}
            onFinish={() => setSplashDone(true)}
          />
        )}

        <StatusBar style={isDark || isAmoled ? 'light' : 'dark'} />
      </NavigationThemeProvider>
    </PaperProvider>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <FontSizeProvider>
            <FavoritesProvider>
              <NavigationRoot />
            </FavoritesProvider>
          </FontSizeProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}