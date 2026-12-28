import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Modal, StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useMobileAuth } from '../../src/context/AuthContext';
import { getMobileSupabaseClient } from '../../src/services/supabaseClient';
import { validateRestroPilotQr } from '../../src/services/qrValidator';
import { requestAndRegisterPushToken } from '../../src/services/notifications';
import { authenticateWithBiometrics, getBiometricStatus } from '../../src/services/biometrics';
import { useOrbitTheme } from '../../src/theme/orbitTheme';
import { useMobileLocale } from '../../src/i18n/translations';
import {
  OrbitBadge,
  OrbitButton,
  OrbitCard,
  OrbitScreen,
} from '../../src/components/OrbitPrimitives';

interface NotificationItem {
  id: string;
  title: string;
  body: string;
  category: string;
  is_read: boolean;
  created_at: string;
}

export default function MoreAndSettingsScreen() {
  const { activeRestaurant, user, signOut, isOnline, allowedWorkspaces } = useMobileAuth();
  const { palette, themeMode, setThemeMode } = useOrbitTheme();
  const { locale, setLocale, t } = useMobileLocale();

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [lowStockNames, setLowStockNames] = useState<string[]>([]);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();
  const [biometricSupported, setBiometricSupported] = useState(false);

  const loadMoreData = useCallback(async () => {
    const bio = await getBiometricStatus();
    setBiometricSupported(bio.supported && bio.enrolled);

    const client = getMobileSupabaseClient();
    if (!client || !activeRestaurant?.restaurantId || !user?.id) return;

    const { data: notifData } = await client
      .from('notifications')
      .select('id, title, body, category, is_read, created_at')
      .eq('restaurant_id', activeRestaurant.restaurantId)
      .eq('recipient_user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(10);

    setNotifications(notifData ?? []);

    if (allowedWorkspaces.includes('inventory')) {
      const { data: ingData } = await client
        .from('inventory_items')
        .select('name, current_quantity, low_stock_threshold')
        .eq('restaurant_id', activeRestaurant.restaurantId)
        .eq('is_active', true);

      const low = (ingData ?? [])
        .filter((i) => Number(i.current_quantity ?? 0) <= Number(i.low_stock_threshold ?? 0))
        .map((i) => i.name);
      setLowStockNames(low);
    }
  }, [activeRestaurant?.restaurantId, user?.id, allowedWorkspaces]);

  useEffect(() => {
    void loadMoreData();
  }, [loadMoreData]);

  const handleOpenScanner = async () => {
    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) {
        Alert.alert('Camera Permission', 'Camera access is needed only when scanning QR codes.');
        return;
      }
    }
    setScannerOpen(true);
  };

  const handleBarcodeScanned = ({ data }: { data: string }) => {
    setScannerOpen(false);
    const result = validateRestroPilotQr(data);
    if (result.kind === 'REJECTED') {
      Alert.alert('QR Rejected', result.reason);
      return;
    }
    if (result.kind === 'TABLE_QR') {
      Alert.alert('Table QR Verified', `Table Code: ${result.tableCode}`);
    } else {
      Alert.alert('Receipt QR Verified', `Receipt Token: ${result.receiptToken}`);
    }
  };

  const handleEnablePush = async () => {
    const client = getMobileSupabaseClient();
    const res = await requestAndRegisterPushToken(
      client,
      activeRestaurant?.restaurantId ?? null,
      user?.id ?? null
    );
    Alert.alert(
      res.granted ? 'Notifications Ready' : 'Permission Denied',
      res.token ? `Device registered for push alerts.` : res.note ?? 'In-app alerts active.'
    );
  };

  const handleBiometricTest = async () => {
    const ok = await authenticateWithBiometrics('Verify Biometric App Lock');
    Alert.alert('Biometric Lock', ok ? 'Biometric verification succeeded.' : 'Verification cancelled or failed.');
  };

  return (
    <OrbitScreen>
      <Text style={[styles.title, { color: palette.text }]}>{t('settings')} & Studio</Text>

      <OrbitCard style={styles.card}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>
          QR Scanner & Notifications
        </Text>
        <View style={styles.row}>
          <OrbitButton
            title={t('qrScanner')}
            variant="primary"
            onPress={() => void handleOpenScanner()}
            style={styles.flexBtn}
          />
          <OrbitButton
            title="Enable Push"
            variant="accent"
            onPress={() => void handleEnablePush()}
            style={styles.flexBtn}
          />
        </View>
      </OrbitCard>

      {allowedWorkspaces.includes('inventory') ? (
        <OrbitCard style={styles.card}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>
            Inventory Low-Stock Alerts ({lowStockNames.length})
          </Text>
          {lowStockNames.length === 0 ? (
            <Text style={{ color: palette.textSecondary, fontSize: 13 }}>
              All tracked ingredients are above minimum stock levels.
            </Text>
          ) : (
            <Text style={{ color: palette.warning, fontSize: 13, fontWeight: '600' }}>
              Low stock: {lowStockNames.slice(0, 8).join(', ')}
            </Text>
          )}
        </OrbitCard>
      ) : null}

      <OrbitCard style={styles.card}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>
          {t('notifications')} ({notifications.length})
        </Text>
        {notifications.length === 0 ? (
          <Text style={{ color: palette.textSecondary, fontSize: 13 }}>
            No recent notifications.
          </Text>
        ) : (
          notifications.slice(0, 5).map((n) => (
            <View key={n.id} style={[styles.notifItem, { borderColor: palette.border }]}>
              <OrbitBadge label={n.category} tone={n.is_read ? 'neutral' : 'primary'} />
              <Text style={{ color: palette.text, fontWeight: '700', marginTop: 4 }}>{n.title}</Text>
              <Text style={{ color: palette.textSecondary, fontSize: 12 }}>{n.body}</Text>
            </View>
          ))
        )}
      </OrbitCard>

      <OrbitCard style={styles.card}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>Orbit OS Appearance & Language</Text>
        <View style={styles.row}>
          <OrbitButton
            title="Orbit Dark"
            variant={themeMode === 'dark' ? 'primary' : 'ghost'}
            onPress={() => setThemeMode('dark')}
            style={styles.flexBtn}
          />
          <OrbitButton
            title="Ivory Luxe"
            variant={themeMode === 'light' ? 'primary' : 'ghost'}
            onPress={() => setThemeMode('light')}
            style={styles.flexBtn}
          />
        </View>
        <View style={styles.row}>
          {(['en', 'hi', 'gu'] as const).map((code) => (
            <OrbitButton
              key={code}
              title={code.toUpperCase()}
              variant={locale === code ? 'accent' : 'ghost'}
              onPress={() => setLocale(code)}
              style={styles.flexBtn}
            />
          ))}
        </View>
        {biometricSupported ? (
          <OrbitButton
            title="Test Biometric App Lock"
            variant="ghost"
            onPress={() => void handleBiometricTest()}
          />
        ) : null}
      </OrbitCard>

      <OrbitCard style={styles.card}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>About RestroPilot Mobile</Text>
        <Text style={{ color: palette.textSecondary, fontSize: 12 }}>
          RestroPilot v1.0.0 · {t('tagline')} · {t('credit')}
        </Text>
        <Text style={{ color: palette.textSecondary, fontSize: 12 }}>
          Status: {isOnline ? 'Connected' : 'Offline'} · Account: {user?.email ?? 'Unknown'}
        </Text>
        <OrbitButton title={t('logout')} variant="danger" onPress={() => void signOut()} />
      </OrbitCard>

      <Modal visible={scannerOpen} animationType="slide" onRequestClose={() => setScannerOpen(false)}>
        <View style={styles.scannerContainer}>
          <CameraView
            style={StyleSheet.absoluteFillObject}
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={handleBarcodeScanned}
          />
          <View style={styles.scannerFooter}>
            <OrbitButton title="Cancel Scan" variant="danger" onPress={() => setScannerOpen(false)} />
          </View>
        </View>
      </Modal>
    </OrbitScreen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 22, fontWeight: '800' },
  card: { gap: 10 },
  sectionTitle: { fontSize: 15, fontWeight: '800' },
  row: { flexDirection: 'row', gap: 8 },
  flexBtn: { flex: 1 },
  notifItem: { paddingVertical: 8, borderBottomWidth: 1 },
  scannerContainer: { flex: 1, backgroundColor: '#000' },
  scannerFooter: { position: 'absolute', bottom: 40, left: 24, right: 24 },
});
