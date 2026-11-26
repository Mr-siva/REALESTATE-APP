import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ApiError } from '@srinivasa/shared';
import { AuthProvider } from '@/lib/auth';
import { colors } from '@/lib/theme';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: (n, e) => !(e instanceof ApiError && e.status < 500) && n < 2 },
  },
});

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerTintColor: colors.navy,
            headerStyle: { backgroundColor: colors.surface },
            headerTitleStyle: { fontWeight: '600' },
            contentStyle: { backgroundColor: colors.surface },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="login" options={{ title: 'Sign In', presentation: 'modal' }} />
          <Stack.Screen name="property/[id]" options={{ title: 'Property Dossier', headerTransparent: false }} />
        </Stack>
      </AuthProvider>
    </QueryClientProvider>
  );
}
