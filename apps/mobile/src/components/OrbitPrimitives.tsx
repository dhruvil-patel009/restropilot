import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useOrbitTheme } from '../theme/orbitTheme';

export function OrbitScreen({
  children,
  refreshing = false,
  onRefresh,
  scrollable = true,
}: {
  children: React.ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  scrollable?: boolean;
}) {
  const { palette } = useOrbitTheme();

  if (!scrollable) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
        <View style={styles.container}>{children}</View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={palette.primary}
              colors={[palette.primary]}
            />
          ) : undefined
        }
      >
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function OrbitCard({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
}) {
  const { palette } = useOrbitTheme();
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: palette.surface,
          borderColor: palette.border,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function OrbitBadge({
  label,
  tone = 'primary',
}: {
  label: string;
  tone?: 'primary' | 'accent' | 'success' | 'warning' | 'danger' | 'neutral';
}) {
  const { palette } = useOrbitTheme();
  const colorMap = {
    primary: { bg: palette.primarySoft, fg: palette.primary },
    accent: { bg: palette.accentSoft, fg: palette.accent },
    success: { bg: 'rgba(16, 185, 129, 0.16)', fg: palette.success },
    warning: { bg: 'rgba(245, 158, 11, 0.16)', fg: palette.warning },
    danger: { bg: 'rgba(239, 68, 68, 0.16)', fg: palette.danger },
    neutral: { bg: palette.surfaceElevated, fg: palette.textSecondary },
  };
  const chosen = colorMap[tone];

  return (
    <View style={[styles.badge, { backgroundColor: chosen.bg }]}>
      <Text style={[styles.badgeText, { color: chosen.fg }]}>{label}</Text>
    </View>
  );
}

export function OrbitButton({
  title,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'accent' | 'ghost' | 'danger';
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
}) {
  const { palette } = useOrbitTheme();

  const bgMap = {
    primary: palette.primary,
    accent: palette.accent,
    ghost: palette.surfaceElevated,
    danger: palette.danger,
  };
  const fg = variant === 'ghost' ? palette.text : '#FFFFFF';

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: bgMap[variant],
          opacity: disabled ? 0.5 : pressed ? 0.86 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} size="small" />
      ) : (
        <Text style={[styles.buttonText, { color: fg }]}>{title}</Text>
      )}
    </Pressable>
  );
}

export function OrbitMetricTile({
  label,
  value,
  sublabel,
}: {
  label: string;
  value: string;
  sublabel?: string;
}) {
  const { palette } = useOrbitTheme();
  return (
    <OrbitCard style={styles.metricTile}>
      <Text style={[styles.metricLabel, { color: palette.textSecondary }]} numberOfLines={1}>
        {label}
      </Text>
      <Text style={[styles.metricValue, { color: palette.text }]} numberOfLines={1}>
        {value}
      </Text>
      {sublabel ? (
        <Text style={[styles.metricSub, { color: palette.primary }]} numberOfLines={1}>
          {sublabel}
        </Text>
      ) : null}
    </OrbitCard>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { flex: 1, paddingHorizontal: 16 },
  scroll: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 36, gap: 14 },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
  },
  badge: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  button: {
    minHeight: 46,
    borderRadius: 14,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    fontSize: 15,
    fontWeight: '700',
  },
  metricTile: {
    flex: 1,
    minWidth: '46%',
    gap: 4,
  },
  metricLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  metricValue: {
    fontSize: 22,
    fontWeight: '800',
  },
  metricSub: {
    fontSize: 11,
    fontWeight: '600',
  },
});
