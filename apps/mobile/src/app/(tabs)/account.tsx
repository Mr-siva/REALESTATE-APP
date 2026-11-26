import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { ENQUIRY_STAGE_LABEL } from '@srinivasa/shared';
import { api, API_URL } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { colors } from '@/lib/theme';
import { Button, Card, Empty, Heading, Loading } from '@/components/ui';

const VISIT_COLOR: Record<string, string> = { PENDING: colors.goldDeep, CONFIRMED: '#047857', COMPLETED: colors.navy, CANCELLED: colors.danger };

export default function Account() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const visits = useQuery({ queryKey: ['my-visits'], queryFn: api.visits.mine, enabled: !!user });
  const enquiries = useQuery({ queryKey: ['my-enquiries'], queryFn: api.enquiries.mine, enabled: !!user });

  if (!user)
    return (
      <View style={{ padding: 16 }}>
        <Empty icon="person-circle-outline" title="Private Client Portal" text="Sign in with your mobile number or email to view full dossiers, your shortlist and visit schedule." />
        <Button title="Login / Sign Up" onPress={() => router.push('/login')} />
        <Text style={{ color: colors.slate, fontSize: 11, textAlign: 'center', marginTop: 24 }}>API: {API_URL}</Text>
      </View>
    );

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 16, gap: 16 }}>
      <View style={st.hero}>
        <Text style={st.eyebrow}>CLIENT PORTAL</Text>
        <Text style={st.name}>Welcome, {user.name}</Text>
        <Text style={{ color: 'rgba(255,255,255,0.7)' }}>
          {user.phone ? `+91 ${user.phone}` : user.email} {user.city ? `· ${user.city}` : ''}
        </Text>
        <Text style={{ color: 'rgba(255,255,255,0.7)', marginTop: 4 }}>WhatsApp updates: {user.whatsappConsent ? 'On' : 'Off'}</Text>
        {user.tier && <Text style={st.tier}>{user.tier}</Text>}
      </View>

      <Heading eyebrow="Schedule" title="Site Visits" size={22} />
      {visits.isLoading ? (
        <Loading />
      ) : !visits.data?.length ? (
        <Text style={{ color: colors.slate }}>No visits yet — open a property to schedule one.</Text>
      ) : (
        visits.data.map((v) => (
          <Card key={v.id} style={{ padding: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '700', color: colors.navy }}>{v.property?.title}</Text>
              <Text style={{ color: colors.slate }}>
                {v.date} · {v.timeSlot}
                {v.chauffeur ? ' · Chauffeur' : ''}
              </Text>
            </View>
            <Text style={{ color: VISIT_COLOR[v.status], fontWeight: '700', fontSize: 12 }}>{v.status}</Text>
          </Card>
        ))
      )}

      <Heading eyebrow="Advisory" title="Your Enquiries" size={22} />
      {enquiries.isLoading ? (
        <Loading />
      ) : !enquiries.data?.length ? (
        <Text style={{ color: colors.slate }}>No enquiries yet.</Text>
      ) : (
        enquiries.data.map((e) => (
          <Card key={e.id} style={{ padding: 14, gap: 4 }}>
            <Text style={{ fontWeight: '700', color: colors.navy }}>{e.property?.title ?? 'General enquiry'}</Text>
            <Text style={{ color: colors.inkSoft }} numberOfLines={2}>
              {e.message}
            </Text>
            <Text style={{ color: colors.goldText, fontSize: 12, fontWeight: '700' }}>{ENQUIRY_STAGE_LABEL[e.stage]}</Text>
          </Card>
        ))
      )}

      <Button title="Log out" variant="outline" icon="log-out-outline" onPress={() => logout()} />
    </ScrollView>
  );
}

const st = StyleSheet.create({
  hero: { backgroundColor: colors.navy, borderRadius: 16, padding: 20, gap: 4 },
  eyebrow: { color: colors.gold, fontSize: 11, letterSpacing: 1.3, fontWeight: '700' },
  name: { color: colors.white, fontSize: 26, fontFamily: 'serif', fontWeight: '600' },
  tier: { alignSelf: 'flex-start', marginTop: 8, color: colors.gold, borderWidth: 1, borderColor: colors.gold, borderRadius: 4, paddingHorizontal: 8, paddingVertical: 2, fontSize: 11, fontWeight: '700' },
});
