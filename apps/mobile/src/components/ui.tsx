import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ApiError } from '@srinivasa/shared';
import { colors, fonts, shadow } from '../lib/theme';

export function errorMessage(e: unknown): string {
  if (e instanceof ApiError) {
    const d = Array.isArray(e.details) ? (e.details as { message: string }[]).map((x) => x.message).join(', ') : '';
    return d ? `${e.message}: ${d}` : e.message;
  }
  if (e instanceof TypeError) return 'Cannot reach the server. Check your connection and EXPO_PUBLIC_API_URL.';
  return e instanceof Error ? e.message : 'Something went wrong';
}

type Variant = 'primary' | 'outline' | 'gold' | 'ghost';

export function Button({
  title,
  onPress,
  variant = 'primary',
  icon,
  disabled,
  loading,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: Variant;
  icon?: keyof typeof Ionicons.glyphMap;
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
}) {
  const v = btn[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!(disabled || loading) }}
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [s.btn, v.box, (disabled || loading) && { opacity: 0.5 }, pressed && { opacity: 0.85 }, style]}
    >
      {loading ? <ActivityIndicator color={v.text.color} /> : icon ? <Ionicons name={icon} size={18} color={v.text.color} /> : null}
      <Text style={[s.btnText, v.text]}>{title}</Text>
    </Pressable>
  );
}

const btn: Record<Variant, { box: ViewStyle; text: { color: string } }> = {
  primary: { box: { backgroundColor: colors.navy }, text: { color: colors.white } },
  outline: { box: { borderWidth: 1, borderColor: colors.navy, backgroundColor: colors.white }, text: { color: colors.navy } },
  gold: { box: { backgroundColor: colors.gold }, text: { color: colors.navy } },
  ghost: { box: { backgroundColor: 'transparent' }, text: { color: colors.navy } },
};

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput placeholderTextColor={colors.slate} accessibilityLabel={label} {...props} style={[s.input, props.multiline && { minHeight: 96, textAlignVertical: 'top' }, props.style]} />
    </View>
  );
}

export function ReraTag({ number }: { number: string }) {
  return (
    <View style={s.rera} accessibilityLabel={`MahaRERA registration ${number}`}>
      <Ionicons name="shield-checkmark" size={13} color={colors.emerald} />
      <Text style={s.reraText}>MahaRERA: {number}</Text>
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function Heading({ eyebrow, title, size = 26 }: { eyebrow?: string; title: string; size?: number }) {
  return (
    <View style={{ gap: 4 }}>
      {eyebrow && <Text style={s.eyebrow}>{eyebrow.toUpperCase()}</Text>}
      <Text style={[s.heading, { fontSize: size, lineHeight: size * 1.2 }]}>{title}</Text>
    </View>
  );
}

export function Notice({ kind = 'error', children }: { kind?: 'error' | 'success' | 'info'; children: ReactNode }) {
  const c = kind === 'error' ? ['#FEF2F2', '#991B1B'] : kind === 'success' ? ['#ECFDF5', '#065F46'] : [colors.surfaceLow, colors.navy];
  return (
    <View style={[s.notice, { backgroundColor: c[0] }]} accessibilityRole={kind === 'error' ? 'alert' : undefined}>
      <Text style={{ color: c[1], fontSize: 14 }}>{children}</Text>
    </View>
  );
}

export function Loading() {
  return (
    <View style={{ padding: 40, alignItems: 'center' }}>
      <ActivityIndicator color={colors.gold} />
    </View>
  );
}

export function Empty({ icon, title, text }: { icon: keyof typeof Ionicons.glyphMap; title: string; text?: string }) {
  return (
    <View style={{ alignItems: 'center', padding: 32, gap: 8 }}>
      <Ionicons name={icon} size={36} color={colors.gold} />
      <Text style={[s.heading, { fontSize: 20 }]}>{title}</Text>
      {text && <Text style={{ color: colors.slate, textAlign: 'center' }}>{text}</Text>}
    </View>
  );
}

export const s = StyleSheet.create({
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 10, paddingVertical: 14, paddingHorizontal: 18 },
  btnText: { fontSize: 15, fontWeight: '600' },
  label: { fontSize: 12, fontWeight: '500', color: colors.slate },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, backgroundColor: colors.white, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: colors.ink },
  rera: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', backgroundColor: 'rgba(15,42,68,0.06)', borderWidth: 1, borderColor: colors.border, borderRadius: 4, paddingHorizontal: 8, paddingVertical: 4 },
  reraText: { fontSize: 11, color: colors.slate, fontWeight: '500' },
  card: { backgroundColor: colors.white, borderRadius: 16, borderWidth: 1, borderColor: colors.hair, ...shadow },
  eyebrow: { fontSize: 11, fontWeight: '700', letterSpacing: 1.3, color: colors.goldDeep },
  heading: { fontFamily: fonts.display, color: colors.navy, fontWeight: '600' },
  notice: { borderRadius: 10, padding: 12 },
});
