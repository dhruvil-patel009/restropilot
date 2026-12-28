import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Modal, StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { useMobileAuth } from '../../src/context/AuthContext';
import { getMobileSupabaseClient } from '../../src/services/supabaseClient';
import {
  printOrShareReceiptPdf,
  shareReceiptViaWhatsApp,
} from '../../src/services/receiptShare';
import { useOrbitTheme } from '../../src/theme/orbitTheme';
import {
  OrbitBadge,
  OrbitButton,
  OrbitCard,
  OrbitScreen,
} from '../../src/components/OrbitPrimitives';

interface InvoiceRow {
  id: string;
  invoice_number: string;
  status: string;
  total_paise: number;
  tax_paise: number;
  created_at: string;
}

export default function BillingWorkspaceScreen() {
  const { activeRestaurant, user } = useMobileAuth();
  const { palette } = useOrbitTheme();

  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [selectedUpiInvoice, setSelectedUpiInvoice] = useState<InvoiceRow | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const loadInvoices = useCallback(async () => {
    const client = getMobileSupabaseClient();
    if (!client || !activeRestaurant?.restaurantId) return;

    const { data } = await client
      .from('invoices')
      .select('id, invoice_number, status, total_paise, tax_paise, created_at')
      .eq('restaurant_id', activeRestaurant.restaurantId)
      .order('created_at', { ascending: false })
      .limit(25);

    setInvoices(data ?? []);
  }, [activeRestaurant?.restaurantId]);

  useEffect(() => {
    void loadInvoices();
  }, [loadInvoices]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadInvoices();
    setRefreshing(false);
  };

  const recordPayment = async (invoice: InvoiceRow, method: 'CASH' | 'CARD' | 'UPI') => {
    const client = getMobileSupabaseClient();
    if (!client || !activeRestaurant?.restaurantId || !user) return;

    const { error } = await client.from('payments').insert({
      restaurant_id: activeRestaurant.restaurantId,
      invoice_id: invoice.id,
      amount_paise: invoice.total_paise,
      method,
      status: 'CONFIRMED',
      verified_by: user.id,
      verified_at: new Date().toISOString(),
    });

    if (error) {
      Alert.alert('Payment Error', error.message);
      return;
    }
    setSelectedUpiInvoice(null);
    Alert.alert('Payment Confirmed', `${method} payment recorded for #${invoice.invoice_number}.`);
    await loadInvoices();
  };

  const upiUri =
    selectedUpiInvoice && activeRestaurant?.upiVpa
      ? `upi://pay?pa=${encodeURIComponent(activeRestaurant.upiVpa)}&pn=${encodeURIComponent(
          activeRestaurant.restaurantName
        )}&am=${(selectedUpiInvoice.total_paise / 100).toFixed(2)}&cu=INR&tn=${encodeURIComponent(
          `Invoice ${selectedUpiInvoice.invoice_number}`
        )}`
      : null;

  return (
    <OrbitScreen refreshing={refreshing} onRefresh={() => void onRefresh()}>
      <Text style={[styles.title, { color: palette.text }]}>Mobile POS & GST Billing</Text>

      {invoices.length === 0 ? (
        <OrbitCard>
          <Text style={{ color: palette.textSecondary }}>No invoices found yet.</Text>
        </OrbitCard>
      ) : (
        invoices.map((inv) => (
          <OrbitCard key={inv.id} style={styles.card}>
            <View style={styles.row}>
              <Text style={[styles.invNo, { color: palette.text }]}>#{inv.invoice_number}</Text>
              <OrbitBadge
                label={inv.status}
                tone={inv.status === 'FINALIZED' ? 'success' : 'neutral'}
              />
            </View>
            <Text style={{ color: palette.text, fontSize: 18, fontWeight: '800' }}>
              ₹{(inv.total_paise / 100).toFixed(2)}
            </Text>
            <Text style={{ color: palette.textSecondary, fontSize: 12 }}>
              GST incl.: ₹{(inv.tax_paise / 100).toFixed(2)} ·{' '}
              {new Date(inv.created_at).toLocaleString()}
            </Text>

            <View style={styles.btnRow}>
              <OrbitButton
                title="UPI QR"
                variant="primary"
                onPress={() => setSelectedUpiInvoice(inv)}
                style={styles.flexBtn}
              />
              <OrbitButton
                title="Cash Paid"
                variant="accent"
                onPress={() => void recordPayment(inv, 'CASH')}
                style={styles.flexBtn}
              />
            </View>

            <View style={styles.btnRow}>
              <OrbitButton
                title="PDF Receipt"
                variant="ghost"
                onPress={() =>
                  void printOrShareReceiptPdf({
                    restaurantName: activeRestaurant?.restaurantName ?? 'RestroPilot',
                    invoiceNumber: inv.invoice_number,
                    totalFormatted: `₹${(inv.total_paise / 100).toFixed(2)}`,
                    issuedAt: new Date(inv.created_at).toLocaleString(),
                    items: [
                      {
                        name: `Invoice #${inv.invoice_number} Summary`,
                        qty: 1,
                        lineTotalFormatted: `₹${(inv.total_paise / 100).toFixed(2)}`,
                      },
                    ],
                  })
                }
                style={styles.flexBtn}
              />
              <OrbitButton
                title="WhatsApp"
                variant="ghost"
                onPress={() =>
                  void shareReceiptViaWhatsApp({
                    restaurantName: activeRestaurant?.restaurantName ?? 'RestroPilot',
                    invoiceNumber: inv.invoice_number,
                    totalFormatted: `₹${(inv.total_paise / 100).toFixed(2)}`,
                    issuedAt: new Date(inv.created_at).toLocaleString(),
                    items: [],
                  })
                }
                style={styles.flexBtn}
              />
            </View>
          </OrbitCard>
        ))
      )}

      <Modal
        visible={Boolean(selectedUpiInvoice)}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedUpiInvoice(null)}
      >
        <View style={styles.modalBackdrop}>
          <OrbitCard style={styles.modalCard}>
            <Text style={[styles.invNo, { color: palette.text }]}>Direct Merchant UPI QR</Text>
            <Text style={{ color: palette.textSecondary, fontSize: 13 }}>
              {activeRestaurant?.restaurantName} · #{selectedUpiInvoice?.invoice_number}
            </Text>

            {upiUri ? (
              <View style={styles.qrBox}>
                <QRCode value={upiUri} size={200} />
              </View>
            ) : (
              <Text style={{ color: palette.warning, fontSize: 13 }}>
                Merchant UPI VPA is not configured for this restaurant.
              </Text>
            )}

            <Text style={{ color: palette.textSecondary, fontSize: 11, textAlign: 'center' }}>
              Scanning a QR code does not automatically confirm settlement. Verify UTR/receipt
              before confirming.
            </Text>

            {selectedUpiInvoice ? (
              <OrbitButton
                title="Confirm Verified UPI Payment"
                variant="primary"
                onPress={() => void recordPayment(selectedUpiInvoice, 'UPI')}
              />
            ) : null}
            <OrbitButton
              title="Close"
              variant="ghost"
              onPress={() => setSelectedUpiInvoice(null)}
            />
          </OrbitCard>
        </View>
      </Modal>
    </OrbitScreen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 22, fontWeight: '800' },
  card: { gap: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  invNo: { fontSize: 16, fontWeight: '800' },
  btnRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  flexBtn: { flex: 1 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: { gap: 14, alignItems: 'center' },
  qrBox: { padding: 16, backgroundColor: '#FFFFFF', borderRadius: 16 },
});
