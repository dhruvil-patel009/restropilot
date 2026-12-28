import React, { useEffect } from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMobileAuth } from '../src/context/AuthContext';
import { useOrbitTheme } from '../src/theme/orbitTheme';
import { useMobileLocale } from '../src/i18n/translations';
import splashIcon from '../assets/splash-icon.png';

export default function SplashGateScreen() {
  const router = useRouter();
  const { isLoading, session } = useMobileAuth();
  const { palette } = useOrbitTheme();
  const { t } = useMobileLocale();

  useEffect(() => {
    if (isLoading) return;
    if (session) {
      router.replace('/(tabs)');
    } else {
      router.replace('/(auth)/login');
    }
  }, [isLoading, session, router]);

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      <Image
        source={splashIcon}
        style={styles.logo}
        resizeMode="contain"
      />
      <Text style={[styles.title, { color: palette.text }]}>{t('appName')}</Text>
      <Text style={[styles.tagline, { color: palette.textSecondary }]}>{t('tagline')}</Text>
      <ActivityIndicator color={palette.primary} size="large" style={styles.spinner} />
      <Text style={[styles.credit, { color: palette.textSecondary }]}>{t('credit')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  logo: {
    width: 112,
    height: 112,
    marginBottom: 16,
  },
  title: {
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  tagline: {
    fontSize: 14,
    marginTop: 6,
    textAlign: 'center',
  },
  spinner: {
    marginTop: 28,
  },
  credit: {
    position: 'absolute',
    bottom: 36,
    fontSize: 12,
    fontWeight: '600',
  },
});
