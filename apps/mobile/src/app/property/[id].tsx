import { useState } from 'react';
import { Image, Linking, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatPriceRange, formatSqftRange, PROPERTY_STATUS_LABEL, PROPERTY_TYPE_LABEL, type Property } from '@srinivasa/shared';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useShortlistToggle } from '@/lib/useShortlist';
import { colors } from '@/lib/theme';
import { Button, Card, errorMessage, Field, Heading, Loading, Notice, ReraTag } from '@/components/ui';

const SLOTS = ['10:00', '11:30', '13:00', '15:00', '16:30'] as const;

function nextDays(n: number) {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.now() + (i + 1) * 86400_000);
    return { iso: d.toISOString().slice(0, 10), label: d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }) };
  });
}

/** Opens the Google Maps app / site at the pin. Works without an API key. */
function MapCard({ p }: { p: Property }) {
  const q = p.latitude != null && p.longitude != null ? `${p.latitude},${p.longitude}` : p.address;
  return (
    <Pressable onPress={() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`)} accessibilityRole="link" accessibilityLabel="Open location in Google Maps">
      <Card style={{ padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={st.pin}>
          <Ionicons name="location" size={22} color={colors.gold} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.navy, fontWeight: '600' }}>{p.address}</Text>
          <Text style={{ color: colors.goldDeep, marginTop: 4, fontWeight: '600' }}>Open in Google Maps →</Text>
        </View>
      </Card>
    </Pressable>
  );
}

function VisitBooking({ p }: { p: Property }) {
  const qc = useQueryClient();
  const days = nextDays(7);
  const [date, setDate] = useState(days[0].iso);
  const [slot, setSlot] = useState<(typeof SLOTS)[number]>('11:30');
  const [chauffeur, setChauffeur] = useState(false);
  const m = useMutation({
    mutationFn: () => api.visits.create({ propertyId: p.id, date, timeSlot: slot, chauffeur }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['my-visits'] }),
  });
  if (m.isSuccess) return <Notice kind="success">Private site visit requested for {date} at {slot}. We&apos;ll confirm shortly.</Notice>;
  return (
    <View style={{ gap: 12 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {days.map((d) => (
          <Pressable key={d.iso} onPress={() => setDate(d.iso)} style={[st.pill, date === d.iso && st.pillActive]} accessibilityState={{ selected: date === d.iso }}>
            <Text style={[st.pillText, date === d.iso && { color: colors.white }]}>{d.label}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {SLOTS.map((s) => (
          <Pressable key={s} onPress={() => setSlot(s)} style={[st.pill, slot === s && st.pillActive]} accessibilityState={{ selected: slot === s }}>
            <Text style={[st.pillText, slot === s && { color: colors.white }]}>{s}</Text>
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Switch value={chauffeur} onValueChange={setChauffeur} accessibilityLabel="Arrange a chauffeured pickup" trackColor={{ true: colors.navy }} />
        <Text style={{ color: colors.ink }}>Arrange a chauffeured pickup</Text>
      </View>
      {m.isError && <Notice>{errorMessage(m.error)}</Notice>}
      <Button title="Schedule Private Site Visit" variant="gold" icon="calendar-outline" onPress={() => m.mutate()} loading={m.isPending} />
    </View>
  );
}

function EnquiryForm({ p }: { p: Property }) {
  const [message, setMessage] = useState(`I would like more details about ${p.title}, including the price sheet and floor plans.`);
  const m = useMutation({ mutationFn: () => api.enquiries.create({ propertyId: p.id, message }) });
  if (m.isSuccess) return <Notice kind="success">Enquiry sent. Your advisor will contact you shortly.</Notice>;
  return (
    <View style={{ gap: 12 }}>
      <Field label="Your message" value={message} onChangeText={setMessage} multiline maxLength={2000} />
      {m.isError && <Notice>{errorMessage(m.error)}</Notice>}
      <Button title="Send Enquiry" variant="outline" icon="mail-outline" onPress={() => m.mutate()} loading={m.isPending} disabled={message.trim().length < 5} />
    </View>
  );
}

export default function PropertyDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user, ready } = useAuth();
  const toggle = useShortlistToggle();
  const [active, setActive] = useState(0);
  const q = useQuery({ queryKey: ['property', id], queryFn: () => api.properties.get(id), enabled: !!user });

  if (ready && !user) return <Redirect href={{ pathname: '/login', params: { next: `/property/${id}` } }} />;
  if (!ready || q.isLoading) return <Loading />;
  if (q.isError || !q.data)
    return (
      <View style={{ padding: 16 }}>
        <Notice>{errorMessage(q.error)}</Notice>
      </View>
    );
  const p = q.data;
  const img = p.images[active]?.url ?? p.coverImage;
  const specs: [keyof typeof Ionicons.glyphMap, string, string][] = [
    ['bed-outline', 'Configuration', p.bhk ? `${p.bhk} BHK` : PROPERTY_TYPE_LABEL[p.type]],
    ['resize-outline', 'Carpet Area', formatSqftRange(p.sizeMinSqft, p.sizeMaxSqft)],
    ['water-outline', 'Bathrooms', p.bathrooms ? String(p.bathrooms) : '—'],
    ['layers-outline', 'Floor', p.floor || '—'],
    ['compass-outline', 'Facing', p.facing || '—'],
    ['car-outline', 'Parking', p.parking ? `${p.parking} slots` : '—'],
  ];

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingBottom: 40 }}>
      <View style={{ aspectRatio: 16 / 11, backgroundColor: colors.surfaceLow }}>{img && <Image source={{ uri: img }} style={{ width: '100%', height: '100%' }} accessibilityLabel={p.title} />}</View>
      {p.images.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, padding: 12 }}>
          {p.images.map((im, i) => (
            <Pressable key={im.id} onPress={() => setActive(i)} style={[st.thumb, i === active && { borderColor: colors.gold }]} accessibilityLabel={`Photo ${i + 1}`}>
              <Image source={{ uri: im.url }} style={{ width: '100%', height: '100%' }} />
            </Pressable>
          ))}
        </ScrollView>
      )}

      <View style={{ padding: 16, gap: 18 }}>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          <Text style={st.badgeNavy}>{PROPERTY_TYPE_LABEL[p.type].toUpperCase()}</Text>
          <Text style={st.badgeGold}>{PROPERTY_STATUS_LABEL[p.status].toUpperCase()}</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Heading title={p.title} size={28} />
            <Text style={{ color: colors.slate, marginTop: 4 }}>{p.location}, Mumbai</Text>
          </View>
          <Pressable onPress={() => toggle.mutate(p)} style={st.heart} accessibilityRole="button" accessibilityLabel={p.shortlisted ? 'Remove from shortlist' : 'Add to shortlist'}>
            <Ionicons name={p.shortlisted ? 'heart' : 'heart-outline'} size={22} color={p.shortlisted ? '#EF4444' : colors.navy} />
          </Pressable>
        </View>

        <Card style={{ padding: 16, gap: 6 }}>
          <Text style={{ color: colors.slate, fontSize: 12 }}>PRICE RANGE</Text>
          <Text style={{ fontFamily: 'serif', fontSize: 26, color: colors.navy }}>{formatPriceRange(p.priceMinLakh, p.priceMaxLakh)}</Text>
          <ReraTag number={p.reraNumber} />
          <Text style={{ color: colors.slate, fontSize: 12 }}>Verify at maharera.maharashtra.gov.in before booking.</Text>
        </Card>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {specs.map(([icon, k, v]) => (
            <Card key={k} style={{ width: '31%', padding: 12, gap: 4 }}>
              <Ionicons name={icon} size={18} color={colors.goldDeep} />
              <Text style={{ fontSize: 11, color: colors.slate }}>{k}</Text>
              <Text style={{ fontWeight: '700', color: colors.navy, fontSize: 13 }}>{v}</Text>
            </Card>
          ))}
        </View>

        <View style={{ gap: 8 }}>
          <Heading title="About this residence" size={20} />
          <Text style={{ color: colors.inkSoft, lineHeight: 22 }}>{p.description}</Text>
        </View>

        {p.amenities.length > 0 && (
          <View style={{ gap: 8 }}>
            <Heading title="Curated Amenities" size={20} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {p.amenities.map((a) => (
                <View key={a} style={st.amenity}>
                  <Ionicons name="checkmark-circle" size={14} color={colors.gold} />
                  <Text style={{ color: colors.navy, fontSize: 13 }}>{a}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        <View style={{ gap: 8 }}>
          <Heading title="Location" size={20} />
          <MapCard p={p} />
        </View>

        <Card style={{ padding: 16, gap: 12 }}>
          <Heading title="Book a Private Site Visit" size={20} />
          <VisitBooking p={p} />
        </Card>

        <Card style={{ padding: 16, gap: 12 }}>
          <Heading title="Send an Enquiry" size={20} />
          <EnquiryForm p={p} />
        </Card>
      </View>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  thumb: { width: 84, height: 60, borderRadius: 8, overflow: 'hidden', borderWidth: 2, borderColor: 'transparent' },
  badgeNavy: { backgroundColor: colors.navy, color: colors.white, fontSize: 10, fontWeight: '700', letterSpacing: 1, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4, overflow: 'hidden' },
  badgeGold: { color: colors.goldText, borderWidth: 1, borderColor: colors.gold, fontSize: 10, fontWeight: '700', letterSpacing: 1, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4 },
  heart: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  pin: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.navy, alignItems: 'center', justifyContent: 'center' },
  pill: { borderWidth: 1, borderColor: colors.border, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.white },
  pillActive: { backgroundColor: colors.navy, borderColor: colors.navy },
  pillText: { color: colors.navy, fontSize: 13, fontWeight: '500' },
  amenity: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.surfaceLow, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 6 },
});
