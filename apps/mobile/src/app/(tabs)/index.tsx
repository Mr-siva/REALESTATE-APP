import { ImageBackground, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { IMAGES } from '@srinivasa/shared';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { colors } from '@/lib/theme';
import { PropertyCard } from '@/components/PropertyCard';
import { errorMessage, Heading, Loading, Notice } from '@/components/ui';

const TRUST = [
  ['15+', 'Years Legacy'],
  ['2,000+', 'Families'],
  ['100%', 'RERA Registered'],
];

export default function Home() {
  const router = useRouter();
  const { user } = useAuth();
  const locations = useQuery({ queryKey: ['locations'], queryFn: api.properties.locations });
  const featured = useQuery({
    queryKey: ['properties', user ? 'full' : 'public', 'featured'],
    queryFn: () => (user ? api.properties.list({ pageSize: 4 }) : api.properties.publicList({ pageSize: 4 })),
  });

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" style={{ backgroundColor: colors.surface }}>
      <ImageBackground source={{ uri: IMAGES.hero }} style={st.hero} imageStyle={{ opacity: 0.55 }}>
        <SafeAreaView edges={['top']} style={{ padding: 20, gap: 14 }}>
          <View style={st.brandRow}>
            <View style={st.logo}>
              <Ionicons name="business" size={18} color={colors.navy} />
            </View>
            <View>
              <Text style={st.brand}>Srinivasa</Text>
              <Text style={st.brandSub}>PROPERTIES</Text>
            </View>
          </View>
          <Text style={st.heroTitle}>Find Your Dream Property in Mumbai</Text>
          <Text style={st.heroText}>Architectural permanence and understated luxury across Mumbai&apos;s most coveted addresses.</Text>
          <Pressable style={st.search} onPress={() => router.push('/properties')} accessibilityRole="search">
            <Ionicons name="search" size={18} color={colors.slate} />
            <Text style={{ color: colors.slate, flex: 1 }}>Search by location, type or budget</Text>
          </Pressable>
        </SafeAreaView>
      </ImageBackground>

      <View style={st.trust}>
        {TRUST.map(([v, k]) => (
          <View key={k} style={{ flex: 1, alignItems: 'center' }}>
            <Text style={st.trustValue}>{v}</Text>
            <Text style={st.trustLabel}>{k}</Text>
          </View>
        ))}
      </View>

      <View style={{ padding: 20, gap: 12 }}>
        <Heading eyebrow="Explore" title="Prime Locations" size={22} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {(locations.data ?? []).map((l) => (
            <Pressable key={l} style={st.chip} onPress={() => router.push({ pathname: '/properties', params: { location: l } })}>
              <Text style={{ color: colors.navy, fontWeight: '500' }}>{l}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      <View style={{ paddingHorizontal: 20, gap: 16, paddingBottom: 24 }}>
        <Heading eyebrow="Curated Portfolio" title="Featured Properties" size={22} />
        {featured.isLoading ? (
          <Loading />
        ) : featured.isError ? (
          <Notice>{errorMessage(featured.error)}</Notice>
        ) : (
          featured.data!.items.map((p) => <PropertyCard key={p.id} property={p} locked={!user} />)
        )}
        <Pressable onPress={() => router.push('/properties')}>
          <Text style={{ color: colors.goldDeep, fontWeight: '700', textAlign: 'center' }}>View all developments →</Text>
        </Pressable>
      </View>

      <Pressable style={st.wa} onPress={() => Linking.openURL('https://wa.me/?text=Hello%20Srinivasa%20Advisory')} accessibilityRole="link">
        <Ionicons name="logo-whatsapp" size={22} color={colors.white} />
        <Text style={{ color: colors.white, fontWeight: '700' }}>Inquire with Advisory</Text>
      </Pressable>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  hero: { backgroundColor: colors.navyDeep, paddingBottom: 24 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logo: { width: 34, height: 34, borderRadius: 8, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  brand: { color: colors.white, fontSize: 18, fontFamily: 'serif' },
  brandSub: { color: colors.gold, fontSize: 9, letterSpacing: 2, fontWeight: '700' },
  heroTitle: { color: colors.white, fontSize: 32, lineHeight: 38, fontFamily: 'serif', fontWeight: '600', marginTop: 24 },
  heroText: { color: 'rgba(255,255,255,0.8)', fontSize: 15, lineHeight: 22 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.white, borderRadius: 12, padding: 14, marginTop: 8 },
  trust: { flexDirection: 'row', backgroundColor: colors.white, marginHorizontal: 20, marginTop: -16, borderRadius: 14, paddingVertical: 14, borderWidth: 1, borderColor: colors.hair },
  trustValue: { fontFamily: 'serif', fontSize: 20, color: colors.navy },
  trustLabel: { fontSize: 11, color: colors.slate },
  chip: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8 },
  wa: { flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.whatsapp, margin: 20, marginTop: 0, borderRadius: 30, paddingVertical: 14 },
});
