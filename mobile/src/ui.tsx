import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

export function Button({ label, onPress, secondary, disabled, selected }: {
  label: string; onPress: () => void; secondary?: boolean; disabled?: boolean; selected?: boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled, selected }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.button, secondary && styles.secondary, (pressed || disabled) && styles.dimmed]}>
    <Text style={[styles.buttonLabel, secondary && styles.secondaryLabel]}>{label}</Text>
  </Pressable>;
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return <View style={styles.stack}>
    <Text style={styles.label}>{label}</Text>
    <TextInput accessibilityLabel={label} placeholderTextColor="#545c65" style={[styles.input, props.multiline && styles.multiline]} {...props} />
  </View>;
}

export function Card({ children }: { children: ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}

export function Heading({ children }: { children: ReactNode }) {
  return <Text accessibilityRole="header" style={styles.heading}>{children}</Text>;
}

export function Message({ children, error }: { children: ReactNode; error?: boolean }) {
  return <Text accessibilityLiveRegion="polite" style={[styles.message, error && styles.error]}>{children}</Text>;
}

export const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f4f8f6' },
  scroller: { width: '100%', maxWidth: 680, alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 20, gap: 16 },
  header: { backgroundColor: '#123d36', paddingHorizontal: 16, paddingVertical: 10, gap: 8, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' },
  brand: { color: '#fff', fontSize: 21, fontWeight: '800', flexShrink: 1 },
  nav: { backgroundColor: '#fff', gap: 4, borderTopWidth: 1, borderColor: '#c7d8d2', flexDirection: 'row', flexWrap: 'wrap', padding: 6 },
  navButton: { flexGrow: 1, flexBasis: '22%', minHeight: 52, alignItems: 'center', justifyContent: 'center', padding: 5, borderRadius: 9 },
  navActive: { backgroundColor: '#d4efe5' },
  heading: { color: '#153832', fontSize: 24, fontWeight: '800' },
  subheading: { color: '#153832', fontSize: 18, fontWeight: '700' },
  label: { color: '#243e3b', fontSize: 15, fontWeight: '700' },
  text: { color: '#293f3b', fontSize: 16 },
  muted: { color: '#495b56', fontSize: 14 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  metric: { flexBasis: 150, flexGrow: 1, gap: 5, borderRadius: 12, backgroundColor: '#e1f2eb', padding: 14 },
  total: { color: '#123d36', fontSize: 26, fontWeight: '800' },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 16, gap: 10, borderColor: '#cbded6', borderWidth: 1 },
  button: { minHeight: 50, paddingVertical: 10, paddingHorizontal: 14, justifyContent: 'center', alignItems: 'center', borderRadius: 9, backgroundColor: '#176553' },
  buttonLabel: { color: '#fff', fontWeight: '700', fontSize: 16, textAlign: 'center' },
  secondary: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#6b8b80' },
  secondaryLabel: { color: '#17483c' },
  dimmed: { opacity: 0.55 },
  input: { color: '#132d28', backgroundColor: '#fff', borderColor: '#73958a', borderWidth: 1, minHeight: 52, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16 },
  multiline: { minHeight: 92, textAlignVertical: 'top' },
  stack: { gap: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  message: { color: '#19473a', backgroundColor: '#e1f2eb', fontSize: 15, padding: 12, borderRadius: 8 },
  error: { color: '#771e27', backgroundColor: '#fff0f0' },
  image: { width: '100%', height: 220, borderRadius: 8 },
});
