import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { colors } from '@/lib/theme';
import { Button, errorMessage, Field, Heading, Notice } from '@/components/ui';

type Channel = 'phone' | 'email';

export default function Login() {
  const router = useRouter();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const { setUser } = useAuth();
  const [channel, setChannel] = useState<Channel>('phone');
  const [step, setStep] = useState<'target' | 'code'>('target');
  const [target, setTarget] = useState('');
  const [code, setCode] = useState('');
  const [isNew, setIsNew] = useState(false);
  const [devCode, setDevCode] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [privacy, setPrivacy] = useState(false);
  const [whatsapp, setWhatsapp] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    setError(null);
    setBusy(true);
    try {
      const r = (await api.auth.requestOtp({ channel, target: target.trim() })) as Awaited<ReturnType<typeof api.auth.requestOtp>> & { devCode?: string };
      setIsNew(r.isNewUser);
      setDevCode(r.devCode ?? null);
      setStep('code');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function verify() {
    setError(null);
    if (isNew && !privacy) return setError('Please accept the privacy policy to create your account.');
    setBusy(true);
    try {
      const r = await api.auth.verifyOtp({
        channel,
        target: target.trim(),
        code,
        ...(isNew ? { name, city: city || undefined, consentPrivacy: privacy, consentWhatsapp: whatsapp } : {}),
      });
      setUser(r.user);
      // In-app paths only (no //host or backslash tricks).
      if (next && next.startsWith('/') && !next.startsWith('//') && !next.includes('\\')) router.replace(next as Href);
      else router.back();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }} keyboardShouldPersistTaps="handled">
        <Heading eyebrow="Client Advisory Access" title="Welcome to Srinivasa" />
        <Text style={{ color: colors.slate }}>Sign in or create your account with a one-time code.</Text>

        {step === 'target' ? (
          <>
            <View style={st.segment} accessibilityRole="tablist">
              {(['phone', 'email'] as const).map((c) => (
                <Pressable
                  key={c}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: channel === c }}
                  style={[st.segItem, channel === c && st.segActive]}
                  onPress={() => {
                    setChannel(c);
                    setTarget('');
                    setError(null);
                  }}
                >
                  <Text style={[st.segText, channel === c && { color: colors.white }]}>{c === 'phone' ? 'Phone OTP' : 'Email'}</Text>
                </Pressable>
              ))}
            </View>
            {channel === 'phone' ? (
              <Field label="Mobile Number (+91)" value={target} onChangeText={(t) => setTarget(t.replace(/\D/g, '').slice(0, 10))} keyboardType="phone-pad" autoComplete="tel" placeholder="98765 43210" />
            ) : (
              <Field label="Email Address" value={target} onChangeText={setTarget} keyboardType="email-address" autoCapitalize="none" autoComplete="email" placeholder="name@example.com" />
            )}
            {error && <Notice>{error}</Notice>}
            <Button title="Send OTP" icon="arrow-forward" onPress={send} loading={busy} disabled={!target} />
          </>
        ) : (
          <>
            <Text style={{ color: colors.inkSoft }}>
              Enter the 6-digit code sent to <Text style={{ fontWeight: '700', color: colors.navy }}>{channel === 'phone' ? `+91 ${target}` : target}</Text>
            </Text>
            {devCode && <Notice kind="info">Development mode — your code is {devCode}</Notice>}
            <Field label="One-Time Password" value={code} onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" autoComplete="one-time-code" maxLength={6} style={{ fontSize: 24, letterSpacing: 8, textAlign: 'center' }} />
            {isNew && (
              <View style={st.signup}>
                <Text style={{ color: colors.goldDeep, fontWeight: '700', fontSize: 11, letterSpacing: 1.2 }}>NEW CLIENT — COMPLETE YOUR PROFILE</Text>
                <Field label="Full Name" value={name} onChangeText={setName} autoComplete="name" />
                <Field label="City (optional)" value={city} onChangeText={setCity} />
                <View style={st.switchRow}>
                  <Switch value={privacy} onValueChange={setPrivacy} accessibilityLabel="I accept the privacy policy" trackColor={{ true: colors.navy }} />
                  <Text style={{ flex: 1, color: colors.ink }}>
                    I accept the privacy policy <Text style={{ color: colors.danger }}>*</Text>
                  </Text>
                </View>
                {channel === 'phone' && (
                  <View style={st.switchRow}>
                    <Switch value={whatsapp} onValueChange={setWhatsapp} accessibilityLabel="Send me updates on WhatsApp" trackColor={{ true: colors.whatsapp }} />
                    <Text style={{ flex: 1, color: colors.ink }}>Send me project updates on WhatsApp (optional)</Text>
                  </View>
                )}
              </View>
            )}
            {error && <Notice>{error}</Notice>}
            <Button title={isNew ? 'Create Account' : 'Verify & Sign In'} onPress={verify} loading={busy} disabled={code.length !== 6 || (isNew && name.trim().length < 2)} />
            <Button title="Use a different number / email" variant="ghost" onPress={() => setStep('target')} />
          </>
        )}
        <Text style={{ color: colors.slate, fontSize: 12, textAlign: 'center' }}>Srinivasa staff will never ask for your OTP.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const st = StyleSheet.create({
  segment: { flexDirection: 'row', backgroundColor: colors.surfaceLow, borderRadius: 12, padding: 4 },
  segItem: { flex: 1, paddingVertical: 10, borderRadius: 9, alignItems: 'center' },
  segActive: { backgroundColor: colors.navy },
  segText: { color: colors.slate, fontWeight: '600' },
  signup: { gap: 12, backgroundColor: colors.goldWash, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: 'rgba(201,162,77,0.35)' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
