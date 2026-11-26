import { useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { PROPERTY_TYPES, PROPERTY_TYPE_LABEL, type PropertyFilter, type PropertyType } from '@srinivasa/shared';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useShortlistToggle } from '@/lib/useShortlist';
import { colors } from '@/lib/theme';
import { PropertyCard } from '@/components/PropertyCard';
import { Empty, errorMessage, Loading, Notice } from '@/components/ui';

const BUDGETS: { label: string; min?: number; max?: number }[] = [
  { label: 'Any budget' },
  { label: '< ₹10 Cr', max: 1000 },
  { label: '₹10–25 Cr', min: 1000, max: 2500 },
  { label: '₹25 Cr +', min: 2500 },
];

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[st.chip, active && st.chipActive]} accessibilityRole="button" accessibilityState={{ selected: active }}>
      <Text style={[st.chipText, active && { color: colors.white }]}>{label}</Text>
    </Pressable>
  );
}

export default function Properties() {
  const { user } = useAuth();
  const params = useLocalSearchParams<{ location?: string }>();
  const [location, setLocation] = useState<string | undefined>(params.location);
  const [type, setType] = useState<PropertyType | undefined>();
  const [bhk, setBhk] = useState<number | undefined>();
  const [budget, setBudget] = useState(0);
  const locations = useQuery({ queryKey: ['locations'], queryFn: api.properties.locations });
  const toggle = useShortlistToggle();

  const filter: PropertyFilter = { location, type, bhk, minBudgetLakh: BUDGETS[budget].min, maxBudgetLakh: BUDGETS[budget].max, pageSize: 50 };
  const list = useQuery({
    queryKey: ['properties', user ? 'full' : 'public', filter],
    queryFn: () => (user ? api.properties.list(filter) : api.properties.publicList(filter)),
  });

  const filters = (
    <View style={{ gap: 10, paddingBottom: 8 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.row}>
        <Chip label="All areas" active={!location} onPress={() => setLocation(undefined)} />
        {(locations.data ?? []).map((l) => (
          <Chip key={l} label={l} active={location === l} onPress={() => setLocation(l)} />
        ))}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.row}>
        <Chip label="All types" active={!type} onPress={() => setType(undefined)} />
        {PROPERTY_TYPES.map((t) => (
          <Chip key={t} label={PROPERTY_TYPE_LABEL[t]} active={type === t} onPress={() => setType(t)} />
        ))}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.row}>
        {BUDGETS.map((b, i) => (
          <Chip key={b.label} label={b.label} active={budget === i} onPress={() => setBudget(i)} />
        ))}
        {[undefined, 2, 3, 4, 5].map((n) => (
          <Chip key={n ?? 'any'} label={n ? `${n} BHK` : 'Any BHK'} active={bhk === n} onPress={() => setBhk(n)} />
        ))}
      </ScrollView>
      {list.data && (
        <Text style={{ color: colors.slate, paddingHorizontal: 16 }}>
          {list.data.total} MahaRERA-registered {list.data.total === 1 ? 'property' : 'properties'}
          {!user ? ' · log in for full details' : ''}
        </Text>
      )}
    </View>
  );

  return (
    <FlatList
      contentInsetAdjustmentBehavior="automatic"
      data={list.data?.items ?? []}
      keyExtractor={(p) => p.id}
      ListHeaderComponent={filters}
      contentContainerStyle={{ paddingVertical: 12, gap: 16 }}
      renderItem={({ item }) => (
        <View style={{ paddingHorizontal: 16 }}>
          <PropertyCard property={item} locked={!user} onToggleShortlist={user ? (p) => toggle.mutate(p) : undefined} />
        </View>
      )}
      ListEmptyComponent={
        list.isLoading ? (
          <Loading />
        ) : list.isError ? (
          <View style={{ padding: 16 }}>
            <Notice>{errorMessage(list.error)}</Notice>
          </View>
        ) : (
          <Empty icon="search-outline" title="No matches" text="Try a different area, type or budget." />
        )
      }
      refreshing={list.isRefetching}
      onRefresh={() => list.refetch()}
    />
  );
}

const st = StyleSheet.create({
  row: { gap: 8, paddingHorizontal: 16 },
  chip: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 7 },
  chipActive: { backgroundColor: colors.navy, borderColor: colors.navy },
  chipText: { color: colors.navy, fontSize: 13, fontWeight: '500' },
});
