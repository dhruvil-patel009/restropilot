import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMobileAuth } from '../../src/context/AuthContext';
import { getMobileSupabaseClient } from '../../src/services/supabaseClient';
import { useOrbitTheme } from '../../src/theme/orbitTheme';
import { useMobileLocale } from '../../src/i18n/translations';
import {
  OrbitBadge,
  OrbitButton,
  OrbitCard,
  OrbitMetricTile,
  OrbitScreen,
} from '../../src/components/OrbitPrimitives';

interface DashboardStats {
  todayOrders: number;
  activeTables: number;
  totalTables: number;
  pendingServiceRequests: number;
  pendingKots: number;
  netSalesMinor: number;
  confirmedCollectionsMinor: number;
  lowStockCount: number;
}

const INITIAL_STATS: DashboardStats = {
  todayOrders: 0,
  activeTables: 0,
  totalTables: 0,
  pendingServiceRequests: 0,
  pendingKots: 0,
  netSalesMinor: 0,
  confirmedCollectionsMinor: 0,
  lowStockCount: 0,
};

function formatMinor(minor: number, currency = 'INR'): string {
  const symbol = currency === 'INR' ? '₹' : `${currency} `;
  return `${symbol}${(minor / 100).toFixed(2)}`;
}

export default function HomeDashboardScreen() {
  const router = useRouter();
  const {
    activeRestaurant,
    memberships,
    setActiveRestaurantId,
    allowedWorkspaces,
    isOnline,
    lastRefreshedAt,
    refreshMemberships,
  } = useMobileAuth();
  const { palette } = useOrbitTheme();
  const { t } = useMobileLocale();
  const [stats, setStats] = useState<DashboardStats>(INITIAL_STATS);
  const [refreshing, setRefreshing] = useState(false);

  const loadStats = useCallback(async () => {
    const client = getMobileSupabaseClient();
    if (!client || !activeRestaurant?.restaurantId) return;
    const rid = activeRestaurant.restaurantId;
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const isoStart = startOfDay.toISOString();

    try {
      const [ordersRes, tablesRes, reqRes, kotRes, invRes, payRes, stockRes] = await Promise.all([
        client
          .from('orders')
          .select('id, status', { count: 'exact', head: false })
          .eq('restaurant_id', rid)
          .gte('created_at', isoStart)
          .neq('status', 'CANCELLED'),
        client
          .from('restaurant_tables')
          .select('id, status')
          .eq('restaurant_id', rid),
        client
          .from('service_requests')
          .select('id', { count: 'exact', head: true })
          .eq('restaurant_id', rid)
          .in('status', ['OPEN', 'ACKNOWLEDGED']),
        client
          .from('kitchen_tickets')
          .select('id', { count: 'exact', head: true })
          .eq('restaurant_id', rid)
          .in('status', ['QUEUED', 'PREPARING']),
        client
          .from('invoices')
          .select('subtotal_paise, discount_paise')
          .eq('restaurant_id', rid)
          .eq('status', 'FINALIZED')
          .gte('created_at', isoStart),
        client
          .from('payments')
          .select('amount_paise')
          .eq('restaurant_id', rid)
          .eq('status', 'CONFIRMED')
          .gte('created_at', isoStart),
        client
          .from('inventory_items')
          .select('id, current_quantity, low_stock_threshold')
          .eq('restaurant_id', rid)
          .eq('is_active', true),
      ]);

      const tables = tablesRes.data ?? [];
      const activeTables = tables.filter((tb) => tb.status === 'OCCUPIED').length;
      const netSalesMinor = (invRes.data ?? []).reduce(
        (acc, row) => acc + Math.max(0, (row.subtotal_paise ?? 0) - (row.discount_paise ?? 0)),
        0
      );
      const confirmedCollectionsMinor = (payRes.data ?? []).reduce(
        (acc, row) => acc + (row.amount_paise ?? 0),
        0
      );
      const lowStockCount = (stockRes.data ?? []).filter(
        (ing) => Number(ing.current_quantity ?? 0) <= Number(ing.low_stock_threshold ?? 0)
      ).length;

      setStats({
        todayOrders: ordersRes.count ?? (ordersRes.data?.length ?? 0),
        activeTables,
        totalTables: tables.length,
        pendingServiceRequests: reqRes.count ?? 0,
        pendingKots: kotRes.count ?? 0,
        netSalesMinor,
        confirmedCollectionsMinor,
        lowStockCount,
      });
    } catch {
      // Keep last known stats when offline
    }
  }, [activeRestaurant?.restaurantId]);

  useEffect(() => {
    void loadStats();
  }, [loadStats]);

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshMemberships();
    await loadStats();
    setRefreshing(false);
  };

  return (
    <OrbitScreen refreshing={refreshing} onRefresh={() => void onRefresh()}>
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <Text style={[styles.greeting, { color: palette.textSecondary }]}>
            {activeRestaurant ? `${activeRestaurant.role} WORKSPACE` : 'RESTROPILOT MOBILE'}
          </Text>
          <Text style={[styles.restaurantName, { color: palette.text }]} numberOfLines={1}>
            {activeRestaurant?.restaurantName ?? 'No Active Restaurant'}
          </Text>
        </View>
        <OrbitBadge
          label={isOnline ? t('online').toUpperCase() : t('offline').toUpperCase()}
          tone={isOnline ? 'success' : 'danger'}
        />
      </View>

      {memberships.length > 1 ? (
        <OrbitCard style={styles.switcherCard}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>
            {t('selectRestaurant')}
          </Text>
          <View style={styles.chipRow}>
            {memberships.map((m) => {
              const selected = m.restaurantId === activeRestaurant?.restaurantId;
              return (
                <Pressable
                  key={m.restaurantId}
                  onPress={() => setActiveRestaurantId(m.restaurantId)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: selected ? palette.primary : palette.surfaceElevated,
                      borderColor: palette.border,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: selected ? '#FFFFFF' : palette.text,
                      fontSize: 12,
                      fontWeight: '700',
                    }}
                  >
                    {m.restaurantName} ({m.role})
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </OrbitCard>
      ) : null}

      <View style={styles.bentoGrid}>
        {allowedWorkspaces.includes('owner') || allowedWorkspaces.includes('pos') ? (
          <>
            <OrbitMetricTile
              label="Today's Net Sales"
              value={formatMinor(stats.netSalesMinor, activeRestaurant?.currencyCode)}
              sublabel="Excl. tax · Finalized"
            />
            <OrbitMetricTile
              label="Confirmed Collections"
              value={formatMinor(stats.confirmedCollectionsMinor, activeRestaurant?.currencyCode)}
              sublabel="Verified payments"
            />
          </>
        ) : null}
        <OrbitMetricTile
          label="Today's Orders"
          value={String(stats.todayOrders)}
          sublabel="Active & completed"
        />
        <OrbitMetricTile
          label="Active Tables"
          value={`${stats.activeTables} / ${stats.totalTables}`}
          sublabel="Live occupancy"
        />
        <OrbitMetricTile
          label="Kitchen Queue"
          value={String(stats.pendingKots)}
          sublabel="New & preparing KOTs"
        />
        <OrbitMetricTile
          label="Service & Stock Alerts"
          value={`${stats.pendingServiceRequests} / ${stats.lowStockCount}`}
          sublabel="Requests · Low stock"
        />
      </View>

      <OrbitCard style={styles.actionsCard}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>Quick Workspaces</Text>
        <View style={styles.actionGrid}>
          {allowedWorkspaces.includes('waiter') ? (
            <OrbitButton
              title="Waiter & Tables"
              onPress={() => router.push('/(tabs)/waiter')}
              style={styles.actionBtn}
            />
          ) : null}
          {allowedWorkspaces.includes('kitchen') ? (
            <OrbitButton
              title="Kitchen KDS"
              variant="accent"
              onPress={() => router.push('/(tabs)/kitchen')}
              style={styles.actionBtn}
            />
          ) : null}
          {allowedWorkspaces.includes('pos') ? (
            <OrbitButton
              title="Mobile POS & UPI"
              variant="ghost"
              onPress={() => router.push('/(tabs)/billing')}
              style={styles.actionBtn}
            />
          ) : null}
          <OrbitButton
            title="QR, Alerts & Settings"
            variant="ghost"
            onPress={() => router.push('/(tabs)/more')}
            style={styles.actionBtn}
          />
        </View>
      </OrbitCard>

      {lastRefreshedAt ? (
        <Text style={[styles.syncNote, { color: palette.textSecondary }]}>
          Last synced: {new Date(lastRefreshedAt).toLocaleTimeString()}
        </Text>
      ) : null}
    </OrbitScreen>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerText: { flex: 1 },
  greeting: { fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  restaurantName: { fontSize: 22, fontWeight: '800', marginTop: 2 },
  switcherCard: { gap: 10 },
  sectionTitle: { fontSize: 15, fontWeight: '800' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  bentoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  actionsCard: { gap: 12 },
  actionGrid: { gap: 10 },
  actionBtn: { width: '100%' },
  syncNote: { fontSize: 11, textAlign: 'center', marginTop: 4 },
});
