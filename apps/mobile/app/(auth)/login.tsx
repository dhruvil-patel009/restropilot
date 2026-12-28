import React, { useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useMobileAuth } from '../../src/context/AuthContext';
import { useOrbitTheme } from '../../src/theme/orbitTheme';
import { useMobileLocale } from '../../src/i18n/translations';
import { OrbitBadge, OrbitButton, OrbitCard, OrbitScreen } from '../../src/components/OrbitPrimitives';
import appIcon from '../../assets/icon.png';

export default function LoginScreen() {
  const router = useRouter();
  const { signIn, sendPasswordReset, isConfigured } = useMobileAuth();
  const { palette } = useOrbitTheme();
  const { t } = useMobileLocale();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSignIn = async () => {
    setErrorMsg(null);
    if (!email.trim() || !password) {
      setErrorMsg('Please enter both work email and password.');
      return;
    }
    setLoading(true);
    const { error } = await signIn(email, password);
    setLoading(false);
    if (error) {
      setErrorMsg(error);
      return;
    }
    router.replace('/(tabs)');
  };

  const handleReset = async () => {
    if (!email.trim()) {
      Alert.alert('Password Recovery', 'Enter your work email first to receive a reset link.');
      return;
    }
    const { error } = await sendPasswordReset(email);
    if (error) {
      Alert.alert('Password Recovery Failed', error);
    } else {
      Alert.alert('Reset Link Sent', 'Check your work email inbox for password reset instructions.');
    }
  };

  return (
    <OrbitScreen>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.wrapper}
      >
        <View style={styles.brandBlock}>
          <Image
            source={appIcon}
            style={styles.icon}
            resizeMode="contain"
          />
          <OrbitBadge label="ORBIT OS MOBILE v1.0.0" tone="primary" />
          <Text style={[styles.title, { color: palette.text }]}>{t('appName')}</Text>
          <Text style={[styles.tagline, { color: palette.textSecondary }]}>{t('tagline')}</Text>
        </View>

        <OrbitCard style={styles.card}>
          {!isConfigured ? (
            <View style={[styles.banner, { backgroundColor: palette.accentSoft }]}>
              <Text style={[styles.bannerText, { color: palette.accent }]}>
                Supabase environment variables (EXPO_PUBLIC_SUPABASE_URL & EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY) are not configured in this build.
              </Text>
            </View>
          ) : null}

          <Text style={[styles.label, { color: palette.textSecondary }]}>{t('email')}</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="owner@restaurant.com"
            placeholderTextColor={palette.textSecondary}
            autoCapitalize="none"
            keyboardType="email-address"
            style={[
              styles.input,
              {
                backgroundColor: palette.surfaceElevated,
                color: palette.text,
                borderColor: palette.border,
              },
            ]}
          />

          <Text style={[styles.label, { color: palette.textSecondary }]}>{t('password')}</Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder="••••••••"
            placeholderTextColor={palette.textSecondary}
            secureTextEntry
            style={[
              styles.input,
              {
                backgroundColor: palette.surfaceElevated,
                color: palette.text,
                borderColor: palette.border,
              },
            ]}
          />

          {errorMsg ? (
            <Text style={[styles.error, { color: palette.danger }]}>{errorMsg}</Text>
          ) : null}

          <OrbitButton
            title={t('signIn')}
            onPress={() => void handleSignIn()}
            loading={loading}
            style={styles.submitBtn}
          />

          <Pressable onPress={() => void handleReset()} style={styles.forgotLink}>
            <Text style={[styles.forgotText, { color: palette.primary }]}>
              {t('forgotPassword')}
            </Text>
          </Pressable>
        </OrbitCard>

        <Text style={[styles.footerCredit, { color: palette.textSecondary }]}>
          {t('credit')}
        </Text>
      </KeyboardAvoidingView>
    </OrbitScreen>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 20, paddingTop: 24 },
  brandBlock: { alignItems: 'center', gap: 8 },
  icon: { width: 76, height: 76, borderRadius: 18, marginBottom: 4 },
  title: { fontSize: 28, fontWeight: '800' },
  tagline: { fontSize: 13, textAlign: 'center' },
  card: { gap: 12 },
  banner: { borderRadius: 12, padding: 12 },
  bannerText: { fontSize: 12, fontWeight: '600', lineHeight: 17 },
  label: { fontSize: 12, fontWeight: '700', marginTop: 4 },
  input: {
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 15,
  },
  error: { fontSize: 13, fontWeight: '600' },
  submitBtn: { marginTop: 6 },
  forgotLink: { alignItems: 'center', paddingVertical: 8 },
  forgotText: { fontSize: 13, fontWeight: '700' },
  footerCredit: { textAlign: 'center', fontSize: 12, fontWeight: '600', marginTop: 8 },
});
