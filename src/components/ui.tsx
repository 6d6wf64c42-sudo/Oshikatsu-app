import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ImageStyle,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { textOnColor } from '../domain/color';
import { useLocalImage } from '../files/useLocalImage';
import { colors, fontFamily, type FontWeight } from '../theme';

type TProps = TextProps & { weight?: FontWeight };

export function T({ weight = 'regular', style, ...props }: TProps) {
  return (
    <Text
      {...props}
      style={[{ color: colors.ink, fontFamily: fontFamily(weight) }, style]}
    />
  );
}

export function Screen({
  children,
  scroll = true,
  insetTop = false,
  contentStyle,
  background,
}: {
  children: ReactNode;
  scroll?: boolean;
  insetTop?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  background?: string;
}) {
  const insets = useSafeAreaInsets();
  const paddingTop = insetTop ? insets.top + 16 : 12;
  const screenStyle = [styles.screen, background ? { backgroundColor: background } : null];
  if (!scroll) {
    return (
      <View style={[screenStyle, { paddingTop, paddingBottom: insets.bottom }, contentStyle]}>{children}</View>
    );
  }
  return (
    <ScrollView
      style={screenStyle}
      contentContainerStyle={[{ paddingHorizontal: 20, paddingTop, paddingBottom: insets.bottom + 120 }, contentStyle]}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function PrimaryButton({
  label,
  onPress,
  disabled,
  busy,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
}) {
  const inactive = disabled || busy;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [styles.primary, inactive && styles.disabled, pressed && !inactive && styles.pressed]}
    >
      {busy ? <ActivityIndicator color={colors.white} /> : <T weight="bold" style={styles.primaryLabel}>{label}</T>}
    </Pressable>
  );
}

export function SecondaryButton({
  label,
  onPress,
  icon,
  disabled,
  fill,
}: {
  label: string;
  onPress: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
  disabled?: boolean;
  fill?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.secondary,
        fill && styles.secondaryFill,
        disabled && styles.disabled,
        pressed && !disabled && styles.pressed,
      ]}
    >
      {icon ? <Ionicons name={icon} size={18} color={colors.ink} /> : null}
      <T weight="medium">{label}</T>
    </Pressable>
  );
}

export function TextButton({
  label,
  onPress,
  destructive,
}: {
  label: string;
  onPress: () => void;
  destructive?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.textButton}>
      <T weight="medium" style={{ color: destructive ? colors.accentDark : colors.muted }}>
        {label}
      </T>
    </Pressable>
  );
}

export function TextField({
  label,
  error,
  hint,
  containerStyle,
  ...props
}: TextInputProps & { label: string; error?: string; hint?: string; containerStyle?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.field, containerStyle]}>
      <T weight="medium" style={styles.label}>
        {label}
      </T>
      <TextInput
        placeholderTextColor={colors.muted}
        {...props}
        style={[
          styles.input,
          { fontFamily: fontFamily('regular'), color: colors.ink },
          props.multiline && styles.multiline,
          error ? styles.inputError : null,
          props.style,
        ]}
      />
      {error ? <T style={styles.error}>{error}</T> : hint ? <T style={styles.hint}>{hint}</T> : null}
    </View>
  );
}

export function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <T style={styles.error}>{message}</T>;
}

export function SectionTitle({ children, action }: { children: string; action?: ReactNode }) {
  return (
    <View style={styles.section}>
      <T weight="display" style={styles.sectionTitle}>
        {children}
      </T>
      {action}
    </View>
  );
}

export function EmptyState({
  title,
  body,
  actionLabel,
  onAction,
}: {
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyMark}>
        <T weight="display" style={styles.emptyMarkText}>
          推
        </T>
      </View>
      <T weight="display" style={styles.emptyTitle}>
        {title}
      </T>
      <T style={styles.emptyBody}>{body}</T>
      {actionLabel && onAction ? <PrimaryButton label={actionLabel} onPress={onAction} /> : null}
    </View>
  );
}

export function OshiAvatar({
  name,
  color,
  imagePath,
  size = 56,
}: {
  name: string;
  color: string;
  imagePath: string | null;
  size?: number;
}) {
  const uri = useLocalImage(imagePath);
  const inner = size - 6;
  return (
    <View style={[styles.avatarRing, { width: size, height: size, borderRadius: size / 2, borderColor: color }]}>
      {uri ? (
        <Image
          source={{ uri }}
          style={{ width: inner, height: inner, borderRadius: inner / 2 }}
          contentFit="cover"
          accessibilityLabel={`${name}の画像`}
        />
      ) : (
        <View
          style={{
            width: inner,
            height: inner,
            borderRadius: inner / 2,
            backgroundColor: color,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <T weight="display" style={{ color: textOnColor(color), fontSize: inner * 0.38 }}>
            {name.slice(0, 1) || '推'}
          </T>
        </View>
      )}
    </View>
  );
}

export function LocalImage({
  path,
  style,
  label,
}: {
  path: string | null;
  style: StyleProp<ImageStyle>;
  label: string;
}) {
  const uri = useLocalImage(path);
  if (!uri) return <View style={[style, styles.imageFallback]} />;
  return <Image source={{ uri }} style={style} contentFit="cover" accessibilityLabel={label} />;
}

export function Chip({
  label,
  selected,
  onPress,
  color,
}: {
  label: string;
  selected?: boolean;
  onPress: () => void;
  color?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: Boolean(selected) }}
      onPress={onPress}
      style={[styles.chip, selected && styles.chipSelected]}
    >
      {color ? <View style={[styles.dot, { backgroundColor: selected ? colors.white : color }]} /> : null}
      <T weight="medium" style={{ color: selected ? colors.white : colors.ink, fontSize: 13 }}>
        {label}
      </T>
    </Pressable>
  );
}

export function IconButton({
  icon,
  label,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.iconButton} hitSlop={8}>
      <Ionicons name={icon} size={22} color={colors.ink} />
    </Pressable>
  );
}

export function MonthPager({
  label,
  onPrevious,
  onNext,
}: {
  label: string;
  onPrevious: () => void;
  onNext: () => void;
}) {
  return (
    <View style={styles.pager}>
      <IconButton icon="chevron-back" label="前の月" onPress={onPrevious} />
      <T weight="display" style={styles.pagerLabel}>
        {label}
      </T>
      <IconButton icon="chevron-forward" label="次の月" onPress={onNext} />
    </View>
  );
}

export const uiStyles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 16,
  },
  primary: {
    minHeight: 52,
    borderRadius: 16,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  primaryLabel: { color: colors.white, fontSize: 16 },
  secondary: {
    minHeight: 48,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 14,
    alignSelf: 'stretch',
  },
  secondaryFill: { flex: 1 },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.75 },
  textButton: { alignItems: 'center', paddingVertical: 12 },
  field: { gap: 6 },
  label: { fontSize: 13, color: colors.muted },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
  },
  multiline: { minHeight: 96, textAlignVertical: 'top' },
  inputError: { borderColor: colors.accent },
  error: { color: colors.accentDark, fontSize: 12 },
  hint: { color: colors.muted, fontSize: 12, lineHeight: 18 },
  section: {
    marginTop: 28,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  sectionTitle: { fontSize: 20 },
  empty: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.line,
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surface,
  },
  emptyMark: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyMarkText: { color: colors.accent, fontSize: 28 },
  emptyTitle: { fontSize: 22, textAlign: 'center' },
  emptyBody: { color: colors.muted, textAlign: 'center', lineHeight: 22, marginBottom: 8 },
  avatarRing: { borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  imageFallback: { backgroundColor: colors.accentSoft },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chipSelected: { backgroundColor: colors.accent, borderColor: colors.accent },
  dot: { width: 8, height: 8, borderRadius: 4 },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  pagerLabel: { fontSize: 22 },
});

export function screenTitleStyle(): TextStyle {
  return { fontSize: 32, marginBottom: 4 };
}
