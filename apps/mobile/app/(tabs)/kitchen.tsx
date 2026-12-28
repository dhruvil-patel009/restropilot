import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useMobileAuth } from '../../src/context/AuthContext';
import { getMobileSupabaseClient } from '../../src/services/supabaseClient';
import { useOrbitTheme } from '../../src/theme/orbitTheme';
import {
  OrbitBadge,
  OrbitButton,
  OrbitCard,
  OrbitScreen,
} from '../../src/components/OrbitPrimitives';

interface KitchenTicketRow {
  id: string;
  ticket_number: string;
  status: string;
  created_at: string;
  station_name_snapshot: string;
}

export default function KitchenWorkspaceScreen() {
  const { activeRestaurant } = useMobileAuth();
  const { palette } = useOrbitTheme();
  const [tickets, setTickets] = useState<KitchenTicketRow[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadTickets = useCallback(async () => {
    const client = getMobileSupabaseClient();
    if (!client || !activeRestaurant?.restaurantId) return;

    const { data } = await client
      .from('kitchen_tickets')
      .select('id, ticket_number, status, created_at, station_name_snapshot')
      .eq('restaurant_id', activeRestaurant.restaurantId)
      .in('status', ['QUEUED', 'PREPARING', 'READY'])
      .order('created_at', { ascending: true })
      .limit(40);

    setTickets(data ?? []);
  }, [activeRestaurant?.restaurantId]);

  useEffect(() => {
    void loadTickets();
    const client = getMobileSupabaseClient();
    if (!client || !activeRestaurant?.restaurantId) return;

    const channel = client
      .channel(`mobile-kds-${activeRestaurant.restaurantId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'kitchen_tickets',
          filter: `restaurant_id=eq.${activeRestaurant.restaurantId}`,
        },
        () => {
          void loadTickets();
        }
      )
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [activeRestaurant?.restaurantId, loadTickets]);

  const advanceTicket = async (ticket: KitchenTicketRow) => {
    const client = getMobileSupabaseClient();
    if (!client) return;
    const nextStatus = ticket.status === 'QUEUED' ? 'PREPARING' : 'READY';
    const patch: { status: 'PREPARING' | 'READY'; prep_started_at?: string; ready_at?: string } = {
      status: nextStatus,
    };
    if (nextStatus === 'PREPARING') patch.prep_started_at = new Date().toISOString();
    if (nextStatus === 'READY') patch.ready_at = new Date().toISOString();

    await client.from('kitchen_tickets').update(patch).eq('id', ticket.id);
    await loadTickets();
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadTickets();
    setRefreshing(false);
  };

  return (
    <OrbitScreen refreshing={refreshing} onRefresh={() => void onRefresh()}>
      <Text style={[styles.title, { color: palette.text }]}>Kitchen Display (KDS)</Text>

      {tickets.length === 0 ? (
        <OrbitCard>
          <Text style={{ color: palette.textSecondary, fontSize: 14 }}>
            No active kitchen tickets right now.
          </Text>
        </OrbitCard>
      ) : (
        tickets.map((ticket) => {
          const tone =
            ticket.status === 'READY'
              ? 'success'
              : ticket.status === 'PREPARING'
                ? 'accent'
                : 'primary';

          return (
            <OrbitCard key={ticket.id} style={styles.ticketCard}>
              <View style={styles.row}>
                <Text style={[styles.ticketNo, { color: palette.text }]}>
                  KOT #{ticket.ticket_number ?? ticket.id.slice(0, 6)}
                </Text>
                <OrbitBadge label={ticket.status} tone={tone} />
              </View>
              <Text style={{ color: palette.textSecondary, fontSize: 12 }}>
                {ticket.station_name_snapshot} · Created {new Date(ticket.created_at).toLocaleTimeString()}
              </Text>
              {ticket.status !== 'READY' ? (
                <OrbitButton
                  title={ticket.status === 'QUEUED' ? 'Start Preparing' : 'Mark Food Ready'}
                  variant={ticket.status === 'QUEUED' ? 'primary' : 'accent'}
                  onPress={() => void advanceTicket(ticket)}
                />
              ) : null}
            </OrbitCard>
          );
        })
      )}
    </OrbitScreen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 22, fontWeight: '800' },
  ticketCard: { gap: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  ticketNo: { fontSize: 17, fontWeight: '800' },
});
