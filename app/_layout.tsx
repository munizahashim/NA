import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { getDb } from '../src/db';
import { AppProvider } from '../src/store/AppProvider';
import { palettes } from '../src/theme/theme';
import { useTheme } from '../src/theme/useTheme';

function Boot({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const { c } = useTheme();

  // Migrations must finish before any screen reads the database.
  useEffect(() => {
    getDb()
      .then(() => setState('ready'))
      .catch(() => setState('failed'));
  }, []);

  if (state === 'loading') {
    return (
      <View style={{ flex: 1, backgroundColor: c.canvas, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={c.primary} />
      </View>
    );
  }

  return <>{children}</>;
}

export default function RootLayout() {
  const { c, isDark } = useTheme();

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <Boot>
          <AppProvider>
            <Stack
              screenOptions={{
                headerStyle: { backgroundColor: c.canvas },
                headerTintColor: c.text,
                headerTitleStyle: { fontWeight: '600' },
                headerShadowVisible: false,
                contentStyle: { backgroundColor: c.canvas },
              }}
            >
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen
                name="onboarding"
                options={{ headerShown: false, gestureEnabled: false }}
              />
              <Stack.Screen name="meeting/[key]" options={{ title: 'Meeting' }} />
              <Stack.Screen name="journal/entry" options={{ title: 'Journal entry' }} />
              <Stack.Screen name="stepwork/index" options={{ title: 'Step work' }} />
              <Stack.Screen name="stepwork/[step]" options={{ title: 'Step' }} />
              <Stack.Screen name="milestones" options={{ title: 'Milestones' }} />
              <Stack.Screen name="settings" options={{ title: 'Settings' }} />
              <Stack.Screen
                name="urge"
                options={{ title: 'Ride it out', presentation: 'fullScreenModal' }}
              />
              <Stack.Screen
                name="grounding"
                options={{ title: 'Grounding', presentation: 'fullScreenModal' }}
              />
            </Stack>
          </AppProvider>
        </Boot>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/** Re-exported so non-hook code (e.g. navigation options) can reach the palette. */
export { palettes };
