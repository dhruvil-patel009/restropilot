import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useMobileAuth } from '../../src/context/AuthContext';
import { getMobileSupabaseClient } from '../../src/services/supabaseClient';
import { useOrbitTheme } from '../../src/theme/orbitTheme';
import {
  OrbitBadge,
  OrbitButton,
  OrbitCard,
  OrbitScreen,
} from '../../src/components/OrbitPrimitives';

interface TableRow {
  id: string;
  display_name: string;
  status: string;
  capacity: number;
}

interface ServiceReqRow {
  id: string;
  request_type: string;
  status: string;
  created_at: string;
  table_id: string;
}

interface MenuItemRow {
  id: string;
  name: string;
  base_price_paise: number;
}

export default function WaiterWorkspaceScreen() {
  const { activeRestaurant, user } = useMobileAuth();
  const { palette } = useOrbitTheme();

  const [tables, setTables] = useState<TableRow[]>([]);
  const [requests, setRequests] = useState<ServiceReqRow[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItemRow[]>([]);
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    const client = getMobileSupabaseClient();
    if (!client || !activeRestaurant?.restaurantId) return;
    const rid = activeRestaurant.restaurantId;

    const [tRes, rRes, mRes] = await Promise.all([
      client
        .from('restaurant_tables')
        .select('id, display_name, status, capacity')
        .eq('restaurant_id', rid)
        .eq('is_active', true)
        .order('display_order'),
      client
        .from('service_requests')
        .select('id, request_type, status, created_at, table_id')
        .eq('restaurant_id', rid)
        .in('status', ['OPEN', 'ACKNOWLEDGED'])
        .order('created_at', { ascending: false })
        .limit(20),
      client
        .from('menu_items')
        .select('id, name, base_price_paise')
        .eq('restaurant_id', rid)
        .eq('is_available', true)
        .order('name')
        .limit(25),
    ]);

    setTables(tRes.data ?? []);
    setRequests(rRes.data ?? []);
    setMenuItems(mRes.data ?? []);
  }, [activeRestaurant?.restaurantId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const resolveRequest = async (id: string) => {
    const client = getMobileSupabaseClient();
    if (!client || !user) return;
    await client
      .from('service_requests')
      .update({ status: 'RESOLVED', resolved_at: new Date().toISOString(), resolved_by: user.id })
      .eq('id', id);
    await loadData();
  };

  const addToCart = (itemId: string) => {
    setCart((prev) => ({ ...prev, [itemId]: (prev[itemId] ?? 0) + 1 }));
  };

  const submitManualOrder = async () => {
    if (submitting) return;
    const client = getMobileSupabaseClient();
    if (!client || !activeRestaurant?.restaurantId || !user) return;
    const entries = Object.entries(cart).filter(([, qty]) => qty > 0);
    if (!selectedTableId || entries.length === 0) {
      Alert.alert('Incomplete Order', 'Select a table and add at least one menu item.');
      return;
    }

    setSubmitting(true);
    try {
      const pItems = entries.map(([menuItemId, quantity]) => ({
        menu_item_id: menuItemId,
        quantity,
      }));
      const idempotencyKey = `mobile-${user.id}-${Date.now()}`;

      const { error } = await client.rpc('submit_manual_order', {
        p_restaurant_id: activeRestaurant.restaurantId,
        p_table_id: selectedTableId,
        p_items: pItems,
        p_idempotency_key: idempotencyKey,
      });

      if (error) {
        Alert.alert('Order Error', error.message);
        return;
      }

      setCart({});
      Alert.alert('Order Submitted', 'Order confirmed and sent to kitchen.');
      await loadData();
    } finally {
      setSubmitting(false);
    }
  };

  const cartCount = Object.values(cart).reduce((a, b) => a + b, 0);

  return (
    <OrbitScreen refreshing={refreshing} onRefresh={() => void onRefresh()}>
      <Text style={[styles.title, { color: palette.text }]}>Waiter Service & Tables</Text>

      <OrbitCard style={styles.card}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>
          Service & Bill Requests ({requests.length})
        </Text>
        {requests.length === 0 ? (
          <Text style={{ color: palette.textSecondary, fontSize: 13 }}>
            No pending customer requests.
          </Text>
        ) : (
          requests.map((req) => (
            <View key={req.id} style={[styles.rowItem, { borderColor: palette.border }]}>
              <View style={styles.rowInfo}>
                <OrbitBadge label={req.request_type} tone="accent" />
                <Text style={{ color: palette.textSecondary, fontSize: 11, marginTop: 4 }}>
                  {new Date(req.created_at).toLocaleTimeString()}
                </Text>
              </View>
              <OrbitButton
                title="Resolve"
                variant="primary"
                onPress={() => void resolveRequest(req.id)}
              />
            </View>
          ))
        )}
      </OrbitCard>

      <OrbitCard style={styles.card}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>Select Table</Text>
        <View style={styles.tableGrid}>
          {tables.map((tbl) => {
            const selected = tbl.id === selectedTableId;
            return (
              <Pressable
                key={tbl.id}
                onPress={() => setSelectedTableId(tbl.id)}
                style={[
                  styles.tableTile,
                  {
                    backgroundColor: selected ? palette.primary : palette.surfaceElevated,
                    borderColor: palette.border,
                  },
                ]}
              >
                <Text style={{ color: selected ? '#FFFFFF' : palette.text, fontWeight: '800' }}>
                  {tbl.display_name}
                </Text>
                <Text
                  style={{
                    color: selected ? '#E2E8F0' : palette.textSecondary,
                    fontSize: 10,
                    fontWeight: '600',
                  }}
                >
                  {tbl.status}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </OrbitCard>

      <OrbitCard style={styles.card}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>
          Quick Order ({cartCount} items)
        </Text>
        {menuItems.map((item) => (
          <View key={item.id} style={[styles.rowItem, { borderColor: palette.border }]}>
            <View style={styles.rowInfo}>
              <Text style={{ color: palette.text, fontWeight: '700' }}>{item.name}</Text>
              <Text style={{ color: palette.textSecondary, fontSize: 12 }}>
                ₹{(item.base_price_paise / 100).toFixed(2)}
              </Text>
            </View>
            <OrbitButton
              title={cart[item.id] ? `Add (${cart[item.id]})` : '+ Add'}
              variant="ghost"
              onPress={() => addToCart(item.id)}
            />
          </View>
        ))}

        {cartCount > 0 ? (
          <OrbitButton
            title={`Submit Order (${cartCount} items)`}
            onPress={() => void submitManualOrder()}
            loading={submitting}
            style={{ marginTop: 8 }}
          />
        ) : null}
      </OrbitCard>
    </OrbitScreen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 22, fontWeight: '800' },
  card: { gap: 12 },
  sectionTitle: { fontSize: 15, fontWeight: '800' },
  rowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    gap: 10,
  },
  rowInfo: { flex: 1 },
  tableGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tableTile: {
    minWidth: 74,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
});
