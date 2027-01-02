// Small building blocks shared by both apps.
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Image, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Feather from '@expo/vector-icons/Feather';
import { colors, fonts } from './theme';

export const Icon = ({ name, size = 22, color = colors.ink }) => <Feather name={name} size={size} color={color} />;

export const T = ({ kind = 'body', style, ...rest }) => <Text style={[text[kind], style]} {...rest} />;

export function Button({ title, label, onPress, busy, disabled, plain, icon, style }) {
  const off = disabled || busy;
  const fg = plain ? colors.green : colors.white;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!off, busy: !!busy }}
      onPress={onPress}
      disabled={off}
      style={({ pressed }) => [s.button, plain && s.buttonPlain, off && s.off, pressed && s.pressed, style]}
    >
      {busy ? <ActivityIndicator color={fg} /> : icon ? <Icon name={icon} size={19} color={fg} /> : null}
      <Text style={[s.buttonText, { color: fg }]}>{title}</Text>
    </Pressable>
  );
}

export function IconButton({ name, label, onPress, color = colors.green, disabled }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} disabled={disabled} style={({ pressed }) => [s.iconButton, disabled && s.off, pressed && s.pressed]}>
      <Icon name={name} color={color} />
    </Pressable>
  );
}

export function Field({ label, hint, error, inputRef, ...input }) {
  return (
    <View style={s.field}>
      <T kind="label">{label}</T>
      <TextInput ref={inputRef} accessibilityLabel={label} placeholderTextColor="#8a9683" style={[s.input, error && s.inputError]} {...input} />
      {error ? <T style={s.fieldError}>{error}</T> : hint ? <T kind="small">{hint}</T> : null}
    </View>
  );
}

/** A password box with an eye button that shows or hides what was typed. */
export function PasswordField({ label = 'Password', inputRef, ...input }) {
  const [shown, setShown] = useState(false);
  return (
    <View style={s.field}>
      <T kind="label">{label}</T>
      <View>
        <TextInput
          ref={inputRef}
          accessibilityLabel={label}
          secureTextEntry={!shown}
          autoCapitalize="none"
          autoCorrect={false}
          style={[s.input, s.inputWithIcon]}
          {...input}
        />
        <View style={s.inputIcon}>
          <IconButton name={shown ? 'eye-off' : 'eye'} label={shown ? 'Hide password' : 'Show password'} color={colors.soft} onPress={() => setShown(!shown)} />
        </View>
      </View>
    </View>
  );
}

export function SearchBox({ value, onChange, placeholder, label }) {
  return (
    <View style={s.searchBox}>
      <Icon name="search" size={19} color={colors.soft} />
      <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor="#74806d" accessibilityLabel={label} autoCorrect={false} style={s.search} />
      {value ? <IconButton name="x" label="Clear search" color={colors.soft} onPress={() => onChange('')} /> : null}
    </View>
  );
}

/** One row of filter buttons. `options`: [[value, label]] */
export function Chips({ options, value, onChange }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={s.chipRow} contentContainerStyle={s.chips}>
      {options.map(([key, label]) => {
        const on = key === value;
        return (
          <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => onChange(key)} style={[s.chip, on && s.chipOn]}>
            <Text style={[s.chipText, on && s.chipTextOn]}>{label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const TONES = { good: [colors.greenDark, colors.pale], warn: [colors.warn, colors.warnBg], off: [colors.soft, colors.mist], bad: [colors.danger, colors.dangerBg] };
export function Tag({ tone, children }) {
  const [color, backgroundColor] = TONES[tone];
  return <View style={[s.tag, { backgroundColor }]}><Text style={[s.tagText, { color }]}>{children}</Text></View>;
}

export function ErrorNote({ message, onRetry }) {
  if (!message) return null;
  return (
    <View style={s.note} accessibilityRole="alert">
      <T style={s.noteText}>{message}</T>
      {onRetry ? <Pressable accessibilityRole="button" onPress={onRetry} hitSlop={10}><Text style={s.noteAction}>Try again</Text></Pressable> : null}
    </View>
  );
}

export function Loading({ label = 'Loading…' }) {
  return <View style={s.loading}><ActivityIndicator color={colors.green} size="large" /><T kind="small">{label}</T></View>;
}

export function Empty({ icon, title, children }) {
  return (
    <View style={s.empty}>
      <View style={s.emptyIcon}><Icon name={icon} size={28} color={colors.green} /></View>
      <T kind="heading" style={s.center}>{title}</T>
      {children ? <T style={[s.center, { color: colors.soft }]}>{children}</T> : null}
    </View>
  );
}

export function Header({ title, subtitle, onBack, onTitlePress, right }) {
  const { top } = useSafeAreaInsets();
  return (
    <View style={[s.header, { paddingTop: top + 10 }]}>
      {onBack ? <IconButton name="arrow-left" label="Back" onPress={onBack} color={colors.white} /> : null}
      <Pressable style={s.headerText} onPress={onTitlePress} disabled={!onTitlePress} accessibilityRole={onTitlePress ? 'button' : 'header'}>
        <Text numberOfLines={1} style={s.headerTitle}>{title}</Text>
        {subtitle ? <Text numberOfLines={1} style={s.headerSub}>{subtitle}</Text> : null}
      </Pressable>
      {right}
    </View>
  );
}

/** Login pages: green top with the logo, form below. */
export function LoginPage({ title, intro, children }) {
  const { top, bottom } = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior="padding" style={s.fill}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[s.login, { paddingBottom: bottom + 24 }]}>
        <View style={[s.loginTop, { paddingTop: top + 34 }]}>
          <Image source={require('../assets/logo.png')} style={s.logo} accessibilityLabel="AV Traders" />
          <Text style={s.loginTitle}>{title}</Text>
          <Text style={s.loginIntro}>{intro}</Text>
        </View>
        <View style={s.loginForm}>{children}</View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** `tabs`: [{ key, label, icon, dot }] */
export function TabBar({ tabs, current, onChange }) {
  const { bottom } = useSafeAreaInsets();
  const many = tabs.length > 5;
  return (
    <View style={[s.tabs, { paddingBottom: bottom + 6 }]} accessibilityRole="tablist">
      {tabs.map((t) => {
        const on = t.key === current;
        return (
          <Pressable key={t.key} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={t.dot ? `${t.label}, new message` : t.label} onPress={() => onChange(t.key)} style={s.tab}>
            <View style={[s.tabIcon, many && s.tabIconSmall, on && s.tabIconOn]}>
              <Icon name={t.icon} size={21} color={on ? colors.greenDark : colors.soft} />
              {t.dot ? <View style={s.dot} /> : null}
            </View>
            <Text numberOfLines={1} style={[s.tabLabel, many && s.tabLabelSmall, on && s.tabLabelOn]}>{t.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Android back button. `onBack` returns true when it handled the press. */
export function useBackButton(onBack) {
  const latest = useRef(onBack);
  latest.current = onBack;
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => latest.current());
    return () => sub?.remove?.();
  }, []);
}

const text = StyleSheet.create({
  title: { fontFamily: fonts.title, fontSize: 28, lineHeight: 34, color: colors.ink },
  heading: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 24, color: colors.ink },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24, color: colors.ink },
  label: { fontFamily: fonts.strong, fontSize: 15, lineHeight: 21, color: colors.ink },
  small: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.soft },
});

const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.paper },
  center: { textAlign: 'center' },
  off: { opacity: 0.55 },
  pressed: { opacity: 0.8 },
  button: { minHeight: 52, borderRadius: 12, paddingHorizontal: 20, paddingVertical: 12, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.green },
  buttonPlain: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: colors.green },
  buttonText: { fontFamily: fonts.bold, fontSize: 16, flexShrink: 1, textAlign: 'center' },
  iconButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  field: { gap: 6 },
  input: { minHeight: 52, borderWidth: 1.5, borderColor: colors.line, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, fontFamily: fonts.body, fontSize: 17, color: colors.ink, backgroundColor: colors.white },
  inputWithIcon: { paddingRight: 56 },
  inputIcon: { position: 'absolute', right: 4, top: 0, bottom: 0, justifyContent: 'center' },
  searchBox: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderColor: colors.line, borderRadius: 26, paddingLeft: 16, minHeight: 52, backgroundColor: colors.white },
  search: { flex: 1, minWidth: 0, minHeight: 48, paddingHorizontal: 10, fontFamily: fonts.body, fontSize: 16, color: colors.ink },
  chipRow: { flexGrow: 0, marginHorizontal: -14 },
  chips: { gap: 10, paddingHorizontal: 14 },
  chip: { minHeight: 44, paddingHorizontal: 18, borderRadius: 22, borderWidth: 1.5, borderColor: colors.line, justifyContent: 'center' },
  chipOn: { backgroundColor: colors.greenDark, borderColor: colors.greenDark },
  chipText: { fontFamily: fonts.strong, fontSize: 15, color: colors.soft },
  chipTextOn: { color: colors.white },
  tag: { borderRadius: 8, paddingHorizontal: 9, paddingVertical: 3 },
  tagText: { fontFamily: fonts.strong, fontSize: 13, lineHeight: 18 },
  inputError: { borderColor: colors.danger },
  fieldError: { fontSize: 14, lineHeight: 20, color: colors.danger },
  note: { backgroundColor: colors.dangerBg, borderRadius: 12, padding: 14, gap: 8 },
  noteText: { fontSize: 15, lineHeight: 22, color: colors.danger },
  noteAction: { fontFamily: fonts.bold, fontSize: 15, color: colors.danger, textDecorationLine: 'underline' },
  loading: { padding: 40, alignItems: 'center', gap: 12 },
  empty: { padding: 32, alignItems: 'center', gap: 10 },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.mist, alignItems: 'center', justifyContent: 'center' },
  header: { backgroundColor: colors.greenDark, paddingBottom: 10, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', minHeight: 60 },
  headerText: { flex: 1, paddingHorizontal: 8, justifyContent: 'center', minHeight: 44 },
  headerTitle: { fontFamily: fonts.title, fontSize: 23, lineHeight: 29, color: colors.white },
  headerSub: { fontFamily: fonts.body, fontSize: 14, lineHeight: 19, color: colors.pale },
  login: { flexGrow: 1 },
  loginTop: { backgroundColor: colors.greenDark, paddingHorizontal: 24, paddingBottom: 30, gap: 10 },
  logo: { width: 76, height: 76, marginBottom: 8 },
  loginTitle: { fontFamily: fonts.title, fontSize: 33, lineHeight: 39, color: colors.white },
  loginIntro: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24, color: colors.pale },
  loginForm: { padding: 24, gap: 18 },
  tabs: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.white, paddingTop: 8 },
  tab: { flex: 1, alignItems: 'center', gap: 3, minHeight: 50 },
  // The white background keeps the corners round when the green one replaces it.
  tabIcon: { paddingHorizontal: 18, paddingVertical: 4, borderRadius: 16, backgroundColor: colors.white },
  tabIconSmall: { paddingHorizontal: 13 },
  tabIconOn: { backgroundColor: colors.pale },
  tabLabel: { fontFamily: fonts.strong, fontSize: 13, lineHeight: 18, color: colors.soft },
  tabLabelSmall: { fontSize: 12, lineHeight: 17 },
  tabLabelOn: { color: colors.greenDark },
  dot: { position: 'absolute', top: 2, right: 12, width: 10, height: 10, borderRadius: 5, backgroundColor: colors.danger, borderWidth: 1.5, borderColor: colors.white },
});
