import { Platform } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider, useTheme } from '@/shared/theme/ThemeContext';
import { FavoritesProvider } from '@/entities/team/model/FavoritesContext';
import { CompetitionProvider } from '@/entities/competition/model/CompetitionContext';
import { SyncProvider } from '@/shared/api/sync/SyncContext';
import { LiveScoresProvider } from '@/shared/api/live/LiveScoresContext';
import { NotificationsProvider } from '@/features/reminders/model/NotificationsContext';
import { AdsProvider, AdsStarter } from '@/features/ads/model/AdsContext';
import { ErrorBoundary } from '@/app/ErrorBoundary';
import { SyncGate } from '@/app/SyncGate';
import { AnimatedSplash } from '@/app/AnimatedSplash';
import { OnboardingGate } from '@/app/OnboardingGate';
import { NotificationResponder } from '@/app/NotificationResponder';
import { WidgetSync } from '@/app/WidgetSync';
import { configureNotifications } from '@/features/reminders/api/notifications';
import { HeaderButton } from '@/shared/ui/HeaderButton';

// AnimatedSplash hides the native splash once it can take over seamlessly.
SplashScreen.preventAutoHideAsync().catch(() => {});
configureNotifications();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      networkMode: 'always',
      staleTime: Infinity,
      retry: false,
    },
  },
});

/** Dark icons over the light theme, light over the dark one, on every screen. */
function ThemedStatusBar() {
  const { colors } = useTheme();
  return <StatusBar style={colors.statusBar} />;
}

/**
 * Android draws the header as iOS does: the title centered at the iOS size
 * and the back chevron in a round bubble (`HeaderButton`), instead of
 * Material's arrow and a title on the left.
 */
function useAndroidHeader() {
  const router = useRouter();
  if (Platform.OS !== 'android') return {};
  return {
    headerTitleAlign: 'center' as const,
    headerBackVisible: false,
    headerLeft: ({ canGoBack }: { canGoBack?: boolean }) =>
      canGoBack ? (
        <HeaderButton
          icon="chevron-left"
          tone="primary"
          accessibilityLabel="Voltar"
          testID="header-back"
          onPress={() => router.back()}
        />
      ) : null,
  };
}

function RootStack() {
  const { colors } = useTheme();
  const androidHeader = useAndroidHeader();

  return (
    <Stack
      screenOptions={{
        headerTintColor: colors.primary,
        headerTitleStyle: {
          color: colors.textPrimary,
          fontWeight: '700',
          // iOS's header title size, on Android too.
          fontSize: 17,
        },
        headerShadowVisible: false,
        // Without it iOS labels the back button with the "(tabs)" group name.
        headerBackButtonDisplayMode: 'minimal',
        headerStyle: { backgroundColor: colors.surface },
        // The same push on both systems: the new screen slides over and the
        // one behind moves a third as far (parallax), Android included.
        animation: 'ios_from_right',
        // iOS: swipe back from anywhere on the screen, not only the edge.
        fullScreenGestureEnabled: true,
        contentStyle: { backgroundColor: colors.background },
        ...androidHeader,
      }}
    >
      <Stack.Screen name="match/[id]" />
      <Stack.Screen name="grand-prix/[id]" />
      <Stack.Screen name="transferencias" />
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <AnimatedSplash>
      <ThemeProvider>
        <ThemedStatusBar />
        <ErrorBoundary>
          <AdsProvider>
            <QueryClientProvider client={queryClient}>
              <SyncProvider>
                <LiveScoresProvider>
                  <FavoritesProvider>
                    <CompetitionProvider>
                      <NotificationsProvider>
                        <SyncGate>
                          <OnboardingGate>
                            <RootStack />
                            <NotificationResponder />
                            <WidgetSync />
                            <AdsStarter />
                          </OnboardingGate>
                        </SyncGate>
                      </NotificationsProvider>
                    </CompetitionProvider>
                  </FavoritesProvider>
                </LiveScoresProvider>
              </SyncProvider>
            </QueryClientProvider>
          </AdsProvider>
        </ErrorBoundary>
      </ThemeProvider>
    </AnimatedSplash>
  );
}
