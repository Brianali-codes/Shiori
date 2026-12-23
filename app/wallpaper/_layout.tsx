import { Stack } from 'expo-router';

export default function WallpaperLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'fade_from_bottom',
      }}
    />
  );
}