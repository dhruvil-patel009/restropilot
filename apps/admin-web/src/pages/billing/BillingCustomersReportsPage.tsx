import * as React from 'react';
import { Download, Plus, Printer, Users } from 'lucide-react';
import { usePermissions } from '@restropilot/auth';
import { hasPermission } from '@restropilot/permissions';
import type { CustomerBillingRecord, InvoiceRecord } from '@restropilot/types';
import { formatCurrencyFromPaise } from '@restropilot/utils';
import {
  BentoCard,
  BentoGrid,
  Button,
  DataTable,
  ErrorState,
  ResponsiveModal,
  SearchInput,
  SelectControl,
  SkeletonLoader,
  StatCard,
  Toast,
} from '@restropilot/ui';
import {
  BillingField,
  BillingStudioHeader,
} from '../../components/billing/BillingStudioHeader';
import { useBillingCommandBundle, useBillingMutations } from '../../hooks/useBillingData';
import { downloadBillingCsvReport } from '../../services/receiptExportService';

export function CustomersBillingPage() {
  const permissions = usePermissions();
  const bundleQuery = useBillingCommandBundle();
  const mutations = useBillingMutations();

  const canManage = hasPermission(permissions, 'customer.manage');
  const [search, setSearch] = React.useState('');
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [fullName, setFullName] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [gstin, setGstin] = React.useState('');
  const [notes, setNotes] = React.useState('');

  const [toast, setToast] = React.useState<{
    title: string;
    desc?: string;
    tone: 'success' | 'error' | 'warning' | 'info';
  } | null>(null);

  const bundle = bundleQuery.data;
  if (bundleQuery.isLoading) return <SkeletonLoader lines={6} />;
  if (bundleQuery.error || !bundle) {
    return (
      <ErrorState
        title="Unable to load Customer Billing History"
        description="Check network and permissions."
        onRetry={() => void bundleQuery.refetch()}
      />
    );
  }

  const currency = bundle.taxConfig.currency;
  const q = search.trim().toLowerCase();
  const rows = bundle.customers.filter((c) => {
    if (!q) return true;
    return `${c.fullName} ${c.phone ?? ''} ${c.email ?? ''} ${c.gstin ?? ''}`
      .toLowerCase()
      .includes(q);
  });

  const openEditor = (c?: CustomerBillingRecord) => {
    setEditingId(c?.id ?? null);
    setFullName(c?.fullName ?? '');
    setPhone(c?.phone ?? '');
    setEmail(c?.email ?? '');
    setGstin(c?.gstin ?? '');
    setNotes(c?.notes ?? '');
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (fullName.trim().length < 2) {
      setToast({ title: 'Customer name is required', tone: 'warning' });
      return;
    }
    try {
      await mutations.upsertCustomer.mutateAsync({
        id: editingId,
        fullName: fullName.trim(),
        phone: phone.trim() || null,
        email: email.trim() || null,
        gstin: gstin.trim().toUpperCase() || null,
        notes: notes.trim() || null,
      });
      setModalOpen(false);
      setToast({ title: 'Customer record saved', tone: 'success' });
    } catch (err) {
      setToast({
        title: 'Save failed',
        desc: err instanceof Error ? err.message : 'Check GSTIN or contact details.',
        tone: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      <BillingStudioHeader
        restaurantName={bundle.taxConfig.restaurantName}
        title="Customer Billing Directory"
        description="Store optional B2B GSTIN, visit counts, and settled lifetime billing totals"
        realtimeState={bundleQuery.realtimeState}
        actions={
          canManage ? (
            <Button size="sm" onClick={() => openEditor()}>
              <Plus className="mr-1.5 h-3.5 w-3.5" />
              Add Customer
            </Button>
          ) : null
        }
      />

      {toast ? (
        <div className="fixed bottom-4 right-4 z-50">
          <Toast
            title={toast.title}
            description={toast.desc}
            tone={toast.tone}
            onClose={() => setToast(null)}
          />
        </div>
      ) : null}

      <BentoCard title="Customers" description="Scoped strictly to your restaurant">
        <div className="mb-4 max-w-md">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search customer name, phone, email, or GSTIN..."
          />
        </div>
        <DataTable<CustomerBillingRecord>
          rowKey={(r) => r.id}
          rows={rows}
          emptyMessage="No customer profiles saved yet."
          columns={[
            {
              key: 'name',
              header: 'Customer',
              render: (r) => (
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-primary" />
                  <div>
                    <div className="font-semibold">{r.fullName}</div>
                    <div className="text-[11px] text-muted-foreground">
                      {r.phone || 'No phone'} {r.email ? `· ${r.email}` : ''}
                    </div>
                  </div>
                </div>
              ),
            },
            {
              key: 'gstin',
              header: 'GSTIN',
              render: (r) => <span className="font-mono text-xs">{r.gstin || '—'}</span>,
            },
            {
              key: 'visits',
              header: 'Settled Bills',
              align: 'right',
              render: (r) => <span className="font-mono">{r.visitCount}</span>,
            },
            {
              key: 'spent',
              header: 'Total Spent',
              align: 'right',
              render: (r) => (
                <span className="font-mono font-semibold">
                  {formatCurrencyFromPaise(r.totalSpentPaise, currency)}
                </span>
              ),
            },
            {
              key: 'edit',
              header: 'Manage',
              align: 'right',
              render: (r) =>
                canManage ? (
                  <Button size="sm" variant="outline" onClick={() => openEditor(r)}>
                    Edit
                  </Button>
                ) : (
                  <span className="text-xs text-muted-foreground">—</span>
                ),
            },
          ]}
        />
      </BentoCard>

      <ResponsiveModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Customer' : 'New Customer'}
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={mutations.upsertCustomer.isPending}
              onClick={() => void handleSave()}
            >
              {mutations.upsertCustomer.isPending ? 'Saving…' : 'Save Customer'}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <BillingField label="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          <BillingField label="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <BillingField label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <BillingField
            label="GSTIN (Optional B2B)"
            value={gstin}
            onChange={(e) => setGstin(e.target.value.toUpperCase())}
            placeholder="24AAACR5055K1Z5"
          />
          <BillingField label="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
      </ResponsiveModal>
    </div>
  );
}

export function BillingReportsPage() {
  const bundleQuery = useBillingCommandBundle();
  const [dateFrom, setDateFrom] = React.useState('');
  const [dateTo, setDateTo] = React.useState('');
  const [modeFilter, setModeFilter] = React.useState('ALL');

  const bundle = bundleQuery.data;
  if (bundleQuery.isLoading) return <SkeletonLoader lines={8} />;
  if (bundleQuery.error || !bundle) {
    return (
      <ErrorState
        title="Unable to load Daily Billing Reports"
        description="Check network and permissions."
        onRetry={() => void bundleQuery.refetch()}
      />
    );
  }

  const currency = bundle.taxConfig.currency;
  const finalizedInvoices = bundle.invoices.filter((inv) => {
    if (inv.status === 'VOID' || inv.status === 'DRAFT') return false;
    if (modeFilter !== 'ALL' && inv.billingMode !== modeFilter) return false;
    const datePart = (inv.finalizedAt ?? inv.issuedAt ?? inv.createdAt).slice(0, 10);
    if (dateFrom && datePart < dateFrom) return false;
    if (dateTo && datePart > dateTo) return false;
    return true;
  });

  const grossSales = finalizedInvoices.reduce((s, i) => s + i.subtotalPaise, 0);
  const totalDiscounts = finalizedInvoices.reduce((s, i) => s + i.discountPaise, 0);
  const cgstSum = finalizedInvoices.reduce((s, i) => s + i.cgstTotalPaise, 0);
  const sgstSum = finalizedInvoices.reduce((s, i) => s + i.sgstTotalPaise, 0);
  const igstSum = finalizedInvoices.reduce((s, i) => s + i.igstTotalPaise, 0);
  const totalBilled = finalizedInvoices.reduce((s, i) => s + i.totalPaise, 0);
  const totalPaid = finalizedInvoices.reduce((s, i) => s + i.paidPaise, 0);
  const totalRefunded = finalizedInvoices.reduce((s, i) => s + i.refundedPaise, 0);

  const exportCsv = () => {
    const headers = [
      'Invoice Number',
      'Date',
      'Mode',
      'Table',
      'Customer',
      'Customer GSTIN',
      'Supply Type',
      'Subtotal (INR)',
      'Discount (INR)',
      'Taxable (INR)',
      'CGST (INR)',
      'SGST (INR)',
      'IGST (INR)',
      'Round Off (INR)',
      'Grand Total (INR)',
      'Paid (INR)',
      'Refunded (INR)',
      'Settlement Status',
    ];
    const rows = finalizedInvoices.map((i) => [
      i.invoiceNumber,
      (i.finalizedAt ?? i.issuedAt ?? i.createdAt).slice(0, 19).replace('T', ' '),
      i.billingMode,
      i.tableLabelSnapshot ?? '',
      i.customerNameSnapshot ?? 'Walk-in',
      i.customerGstinSnapshot ?? '',
      i.taxSupplyType,
      (i.subtotalPaise / 100).toFixed(2),
      (i.discountPaise / 100).toFixed(2),
      (i.taxableSubtotalPaise / 100).toFixed(2),
      (i.cgstTotalPaise / 100).toFixed(2),
      (i.sgstTotalPaise / 100).toFixed(2),
      (i.igstTotalPaise / 100).toFixed(2),
      (i.roundOffPaise / 100).toFixed(2),
      (i.totalPaise / 100).toFixed(2),
      (i.paidPaise / 100).toFixed(2),
      (i.refundedPaise / 100).toFixed(2),
      i.settlementStatus,
    ]);
    downloadBillingCsvReport(
      `restropilot-gst-billing-register-${new Date().toISOString().slice(0, 10)}.csv`,
      headers,
      rows
    );
  };

  return (
    <div className="space-y-6">
      <BillingStudioHeader
        restaurantName={bundle.taxConfig.restaurantName}
        title="Daily Sales, GST Register & Reports"
        description="Distinguish billed sales, CGST/SGST/IGST liability, cash/UPI collections, and refunds"
        realtimeState={bundleQuery.realtimeState}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => window.print()}>
              <Printer className="mr-1.5 h-3.5 w-3.5" />
              Print Register
            </Button>
            <Button size="sm" onClick={exportCsv}>
              <Download className="mr-1.5 h-3.5 w-3.5" />
              Export GST CSV
            </Button>
          </div>
        }
      />

      <BentoCard title="Filters" description="Filter finalized tax register by date & billing mode">
        <div className="grid gap-3 md:grid-cols-3">
          <BillingField
            label="From Date"
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
          />
          <BillingField
            label="To Date"
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
          />
          <SelectControl
            label="Billing Mode"
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value)}
            options={[
              { value: 'ALL', label: 'All Modes' },
              { value: 'DINE_IN', label: 'Dine-In' },
              { value: 'COUNTER', label: 'Counter POS' },
              { value: 'TAKEAWAY', label: 'Takeaway' },
            ]}
          />
        </div>
      </BentoCard>

      <BentoGrid columns={4}>
        <StatCard
          title="Gross Finalized Sales"
          value={formatCurrencyFromPaise(grossSales, currency)}
          delta={`Discounts: ${formatCurrencyFromPaise(totalDiscounts, currency)}`}
        />
        <StatCard
          title="GST Collected (CGST/SGST/IGST)"
          value={formatCurrencyFromPaise(cgstSum + sgstSum + igstSum, currency)}
          delta={`CGST ${formatCurrencyFromPaise(cgstSum, currency)} · SGST ${formatCurrencyFromPaise(sgstSum, currency)}`}
        />
        <StatCard
          title="Net Invoice Value"
          value={formatCurrencyFromPaise(totalBilled, currency)}
          delta={`${finalizedInvoices.length} finalized invoice(s)`}
        />
        <StatCard
          title="Confirmed Collections"
          value={formatCurrencyFromPaise(totalPaid, currency)}
          delta={`Refunded: ${formatCurrencyFromPaise(totalRefunded, currency)}`}
          deltaTone="positive"
        />
      </BentoGrid>

      <BentoCard title="Finalized Invoice Register" description="Exportable CSV separates taxable base from GST">
        <DataTable<InvoiceRecord>
          rowKey={(r) => r.id}
          rows={finalizedInvoices}
          emptyMessage="No finalized invoices in selected filter range."
          columns={[
            {
              key: 'inv',
              header: 'Invoice #',
              render: (r) => <span className="font-mono font-bold">{r.invoiceNumber}</span>,
            },
            {
              key: 'mode',
              header: 'Mode / Supply',
              render: (r) => (
                <span className="text-xs">
                  {r.billingMode} · {r.taxSupplyType}
                </span>
              ),
            },
            {
              key: 'taxable',
              header: 'Taxable',
              align: 'right',
              render: (r) => (
                <span className="font-mono">
                  {formatCurrencyFromPaise(r.taxableSubtotalPaise, currency)}
                </span>
              ),
            },
            {
              key: 'gst',
              header: 'GST',
              align: 'right',
              render: (r) => (
                <span className="font-mono">
                  {formatCurrencyFromPaise(r.taxPaise, currency)}
                </span>
              ),
            },
            {
              key: 'total',
              header: 'Total',
              align: 'right',
              render: (r) => (
                <span className="font-mono font-bold">
                  {formatCurrencyFromPaise(r.totalPaise, currency)}
                </span>
              ),
            },
          ]}
        />
      </BentoCard>
    </div>
  );
}
