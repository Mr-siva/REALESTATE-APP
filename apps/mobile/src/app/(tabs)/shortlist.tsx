import { FlatList, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useShortlistToggle } from '@/lib/useShortlist';
import { PropertyCard } from '@/components/PropertyCard';
import { Button, Empty, errorMessage, Loading, Notice } from '@/components/ui';

export default function Shortlist() {
  const { user } = useAuth();
  const router = useRouter();
  const toggle = useShortlistToggle();
  const q = useQuery({ queryKey: ['shortlist'], queryFn: api.shortlist.list, enabled: !!user });

  if (!user)
    return (
      <View style={{ padding: 16 }}>
        <Empty icon="heart-outline" title="Save properties you love" text="Log in to build your shortlist and book private site visits." />
        <Button title="Login / Sign Up" onPress={() => router.push({ pathname: '/login', params: { next: '/shortlist' } })} />
      </View>
    );

  return (
    <FlatList
      contentInsetAdjustmentBehavior="automatic"
      data={q.data ?? []}
      keyExtractor={(p) => p.id}
      contentContainerStyle={{ padding: 16, gap: 16 }}
      renderItem={({ item }) => <PropertyCard property={item} onToggleShortlist={(p) => toggle.mutate(p)} />}
      ListEmptyComponent={
        q.isLoading ? <Loading /> : q.isError ? <Notice>{errorMessage(q.error)}</Notice> : <Empty icon="heart-outline" title="Nothing saved yet" text="Tap the heart on any property." />
      }
      refreshing={q.isRefetching}
      onRefresh={() => q.refetch()}
    />
  );
}
