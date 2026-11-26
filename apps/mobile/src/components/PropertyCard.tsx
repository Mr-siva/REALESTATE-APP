import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { formatPriceRange, formatSqftRange, PROPERTY_STATUS_LABEL, PROPERTY_TYPE_LABEL, type Property, type PublicProperty } from '@srinivasa/shared';
import { colors } from '../lib/theme';
import { Card, ReraTag, s as ui } from './ui';

function isFull(p: PublicProperty | Property): p is Property {
  return 'bhk' in p;
}

export function PropertyCard({ property: p, locked, onToggleShortlist }: { property: PublicProperty | Property; locked?: boolean; onToggleShortlist?: (p: Property) => void }) {
  const router = useRouter();
  const full = isFull(p) ? p : null;
  const open = () => (locked ? router.push({ pathname: '/login', params: { next: `/property/${p.slug}` } }) : router.push(`/property/${p.slug}`));
  return (
    <Card style={{ overflow: 'hidden' }}>
      <Pressable onPress={open} accessibilityRole="button" accessibilityLabel={`${p.title}, ${p.location}`}>
        <View style={st.imageWrap}>
          {p.coverImage ? <Image source={{ uri: p.coverImage }} style={st.image} resizeMode="cover" /> : <View style={[st.image, { backgroundColor: colors.surfaceLow }]} />}
          <View style={st.badges}>
            <Text style={st.badgeNavy}>{PROPERTY_TYPE_LABEL[p.type].toUpperCase()}</Text>
            <Text style={st.badgeGold}>{PROPERTY_STATUS_LABEL[p.status].toUpperCase()}</Text>
          </View>
        </View>
        <View style={{ padding: 16, gap: 10 }}>
          <View>
            <Text style={[ui.heading, { fontSize: 20 }]}>{p.title}</Text>
            <Text style={{ color: colors.slate, marginTop: 2 }}>
              <Ionicons name="location-outline" size={13} /> {p.location}
            </Text>
          </View>
          <View style={st.metrics}>
            <View style={{ flex: 1 }}>
              <Text style={st.metricLabel}>Price Range</Text>
              <Text style={st.metricValue}>{formatPriceRange(p.priceMinLakh, p.priceMaxLakh)}</Text>
            </View>
            <View style={{ flex: 1, borderLeftWidth: 1, borderLeftColor: colors.border, paddingLeft: 10 }}>
              <Text style={st.metricLabel}>{full && full.bhk > 0 ? `${full.bhk} BHK · Area` : 'Carpet Area'}</Text>
              <Text style={st.metricValue}>{formatSqftRange(p.sizeMinSqft, p.sizeMaxSqft)}</Text>
            </View>
          </View>
          <ReraTag number={p.reraNumber} />
          {locked && (
            <View style={st.lockedCta}>
              <Ionicons name="lock-closed" size={15} color={colors.white} />
              <Text style={{ color: colors.white, fontWeight: '600' }}>Login to view full details</Text>
            </View>
          )}
        </View>
      </Pressable>
      {/* Sibling of the card's Pressable (not nested) so it is a separate, valid button. */}
      {full && onToggleShortlist && (
        <Pressable
          style={st.heart}
          onPress={() => onToggleShortlist(full)}
          accessibilityRole="button"
          accessibilityLabel={full.shortlisted ? 'Remove from shortlist' : 'Add to shortlist'}
          hitSlop={8}
        >
          <Ionicons name={full.shortlisted ? 'heart' : 'heart-outline'} size={20} color={full.shortlisted ? '#EF4444' : colors.navy} />
        </Pressable>
      )}
    </Card>
  );
}

const st = StyleSheet.create({
  imageWrap: { aspectRatio: 16 / 10, backgroundColor: colors.surfaceLow },
  image: { width: '100%', height: '100%' },
  badges: { position: 'absolute', top: 10, left: 10, flexDirection: 'row', gap: 6 },
  badgeNavy: { backgroundColor: colors.navy, color: colors.white, fontSize: 9, fontWeight: '700', letterSpacing: 1, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 4, overflow: 'hidden' },
  badgeGold: { backgroundColor: 'rgba(255,255,255,0.92)', color: colors.goldText, borderWidth: 1, borderColor: colors.gold, fontSize: 9, fontWeight: '700', letterSpacing: 1, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 4, overflow: 'hidden' },
  heart: { position: 'absolute', top: 10, right: 10, width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.92)', alignItems: 'center', justifyContent: 'center' },
  metrics: { flexDirection: 'row', backgroundColor: colors.surfaceLow, borderRadius: 10, padding: 10 },
  metricLabel: { fontSize: 11, color: colors.slate },
  metricValue: { fontSize: 14, fontWeight: '700', color: colors.navy, marginTop: 2 },
  lockedCta: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.navy, borderRadius: 10, paddingVertical: 12 },
});
