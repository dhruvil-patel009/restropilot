import * as React from 'react';
import { Plus, Receipt, Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useTenant } from '@restropilot/auth';
import type { ExpenseType, PaymentMethod, RestaurantExpense } from '@restropilot/types';
import {
  Breadcrumb,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
  ErrorState,
  Input,
  PageHeader,
  ResponsiveModal,
  SkeletonLoader,
  StatCard,
  StatusBadge,
  Toast,
} from '@restropilot/ui';
import { formatCurrencyFromPaise } from '@restropilot/utils';
import { useExpensesData } from '../../hooks/useAnalyticsData';
import {
  SYSTEM_EXPENSE_CATEGORY_DEFAULTS,
  upsertExpenseRecord,
} from '../../services/analyticsService';

export function ExpenseManagementPage() {
  const { activeRestaurantId } = useTenant();
  const queryClient = useQueryClient();
  const { list, categories } = useExpensesData();

  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<RestaurantExpense | null>(null);
  const [selectedDetail, setSelectedDetail] = React.useState<RestaurantExpense | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [toast, setToast] = React.useState<string | null>(null);

  const [title, setTitle] = React.useState('');
  const [category, setCategory] = React.useState('Rent');
  const [expenseType, setExpenseType] = React.useState<ExpenseType>('OPERATING');
  const [amountRupees, setAmountRupees] = React.useState('');
  const [incurredDate, setIncurredDate] = React.useState(() => new Date().toISOString().slice(0, 10));
  const [paymentMethod, setPaymentMethod] = React.useState<PaymentMethod>('CASH');
  const [vendorReference, setVendorReference] = React.useState('');
  const [description, setDescription] = React.useState('');

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setCategory('Rent');
    setExpenseType('OPERATING');
    setAmountRupees('');
    setIncurredDate(new Date().toISOString().slice(0, 10));
    setPaymentMethod('CASH');
    setVendorReference('');
    setDescription('');
    setModalOpen(true);
  };

  const openEdit = (exp: RestaurantExpense) => {
    setEditing(exp);
    setTitle(exp.title);
    setCategory(exp.category);
    setExpenseType(exp.expenseType);
    setAmountRupees((exp.amountPaise / 100).toFixed(2));
    setIncurredDate(exp.incurredAt.slice(0, 10));
    setPaymentMethod(exp.paymentMethod);
    setVendorReference(exp.vendorReference ?? '');
    setDescription(exp.description);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRestaurantId) return;
    const amountPaise = Math.round(Number(amountRupees) * 100);
    if (!Number.isFinite(amountPaise) || amountPaise <= 0) {
      setToast('Enter a valid positive expense amount.');
      return;
    }
    setSaving(true);
    try {
      await upsertExpenseRecord({
        restaurantId: activeRestaurantId,
        expenseId: editing?.id,
        title: title.trim() || category,
        category,
        expenseType,
        amountPaise,
        incurredAt: `${incurredDate}T12:00:00Z`,
        paymentMethod,
        vendorReference: vendorReference.trim() || undefined,
        description: description.trim() || title.trim() || category,
      });
      await queryClient.invalidateQueries({ queryKey: ['bi-expenses', activeRestaurantId] });
      await queryClient.invalidateQueries({ queryKey: ['bi-snapshot', activeRestaurantId] });
      setModalOpen(false);
      setToast(editing ? 'Expense updated and audited.' : 'Expense recorded and audited.');
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Unable to save expense (possible duplicate entry).');
    } finally {
      setSaving(false);
    }
  };

  const expenses = list.data ?? [];
  const totalOperatingPaise = expenses
    .filter((e) => e.expenseType === 'OPERATING' && e.approvalStatus === 'APPROVED')
    .reduce((s, e) => s + e.amountPaise, 0);
  const totalCapitalPaise = expenses
    .filter((e) => e.expenseType === 'CAPITAL' && e.approvalStatus === 'APPROVED')
    .reduce((s, e) => s + e.amountPaise, 0);

  const categoryOptions = Array.from(
    new Set([...SYSTEM_EXPENSE_CATEGORY_DEFAULTS, ...(categories.data ?? []).map((c) => c.name)])
  );

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <Breadcrumb items={[{ label: 'BI Studio' }, { label: 'Expense Management' }]} />
      <PageHeader
        title="Expense Management"
        description="Track operating expenses, capital expenditure, vendor references, and audited corrections without double-counting inventory consumption."
        actions={
          <div className="flex gap-2">
            <Link
              to="/reports"
              className="inline-flex h-9 items-center rounded-md border bg-card px-3 text-xs font-semibold hover:bg-muted"
            >
              ← Executive Dashboard
            </Link>
            <Button size="sm" onClick={openCreate}>
              <Plus className="mr-1.5 h-4 w-4" />
              Add Expense
            </Button>
          </div>
        }
      />

      {list.isLoading ? (
        <Card className="p-6"><SkeletonLoader lines={4} /></Card>
      ) : list.error ? (
        <ErrorState title="Failed to load expenses" description={String(list.error)} onRetry={() => void list.refetch()} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard title="Approved Operating Expenses" value={formatCurrencyFromPaise(totalOperatingPaise)} icon={<Wallet className="h-5 w-5" />} />
            <StatCard title="Capital Expenditure (CapEx)" value={formatCurrencyFromPaise(totalCapitalPaise)} hint="Excluded from operating cost" icon={<Receipt className="h-5 w-5" />} />
            <StatCard title="Recorded Entries" value={String(expenses.length)} hint="Duplicate hash protection active" />
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Expense Ledger</CardTitle>
              <CardDescription>Click any row to inspect details or edit eligible records.</CardDescription>
            </CardHeader>
            <CardContent>
              <DataTable
                rows={expenses}
                rowKey={(r) => r.id}
                emptyMessage="No expenses recorded yet. Click 'Add Expense' to record rent, utilities, or operating costs."
                columns={[
                  {
                    key: 'title',
                    header: 'Expense',
                    render: (r) => (
                      <button
                        type="button"
                        onClick={() => setSelectedDetail(r)}
                        className="text-left font-semibold text-primary hover:underline"
                      >
                        {r.title}
                      </button>
                    ),
                  },
                  { key: 'cat', header: 'Category', render: (r) => r.category },
                  { key: 'type', header: 'Type', render: (r) => <StatusBadge label={r.expenseType} tone="info" /> },
                  { key: 'date', header: 'Date', render: (r) => r.incurredAt.slice(0, 10) },
                  { key: 'amt', header: 'Amount', render: (r) => <span className="font-mono font-semibold">{formatCurrencyFromPaise(r.amountPaise)}</span> },
                  { key: 'status', header: 'Status', render: (r) => <StatusBadge label={r.approvalStatus} tone="success" /> },
                  {
                    key: 'actions',
                    header: 'Actions',
                    render: (r) => (
                      <Button variant="outline" size="sm" onClick={() => openEdit(r)}>
                        Edit
                      </Button>
                    ),
                  },
                ]}
              />
            </CardContent>
          </Card>
        </>
      )}

      <ResponsiveModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Expense' : 'Record New Expense'}
        description="Preventing duplicate entries via normalized date/amount/category fingerprint."
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-3">
          <div>
            <label className="text-xs font-medium">Expense Title</label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Monthly Electricity Bill" required />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-medium">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1 h-9 w-full rounded-md border bg-background px-2.5 text-sm"
              >
                {categoryOptions.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium">Expense Type</label>
              <select
                value={expenseType}
                onChange={(e) => setExpenseType(e.target.value as ExpenseType)}
                className="mt-1 h-9 w-full rounded-md border bg-background px-2.5 text-sm"
              >
                <option value="OPERATING">Operating Expense</option>
                <option value="CAPITAL">Capital Expenditure</option>
              </select>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="text-xs font-medium">Amount (₹)</label>
              <Input type="number" step="0.01" min="0.01" value={amountRupees} onChange={(e) => setAmountRupees(e.target.value)} required />
            </div>
            <div>
              <label className="text-xs font-medium">Date</label>
              <Input type="date" value={incurredDate} onChange={(e) => setIncurredDate(e.target.value)} required />
            </div>
            <div>
              <label className="text-xs font-medium">Payment Method</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="mt-1 h-9 w-full rounded-md border bg-background px-2.5 text-sm"
              >
                <option value="CASH">Cash</option>
                <option value="UPI">UPI</option>
                <option value="CARD">Card / Bank</option>
              </select>
            </div>
          </div>
          <div>
            <label className="text-xs font-medium">Vendor Reference (optional)</label>
            <Input value={vendorReference} onChange={(e) => setVendorReference(e.target.value)} placeholder="Invoice / Bill # or Vendor Name" />
          </div>
          <div>
            <label className="text-xs font-medium">Description</label>
            <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Brief context for audit trail" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save Expense'}</Button>
          </div>
        </form>
      </ResponsiveModal>

      <ResponsiveModal
        open={Boolean(selectedDetail)}
        onClose={() => setSelectedDetail(null)}
        title={selectedDetail?.title ?? 'Expense Details'}
      >
        {selectedDetail ? (
          <div className="space-y-2 text-xs">
            <p><strong>Category:</strong> {selectedDetail.category} ({selectedDetail.expenseType})</p>
            <p><strong>Amount:</strong> {formatCurrencyFromPaise(selectedDetail.amountPaise)}</p>
            <p><strong>Date:</strong> {selectedDetail.incurredAt.slice(0, 10)}</p>
            <p><strong>Method:</strong> {selectedDetail.paymentMethod}</p>
            <p><strong>Vendor Ref:</strong> {selectedDetail.vendorReference ?? '—'}</p>
            <p><strong>Description:</strong> {selectedDetail.description}</p>
            <p><strong>Approval Status:</strong> {selectedDetail.approvalStatus}</p>
          </div>
        ) : null}
      </ResponsiveModal>

      {toast ? <Toast title={toast} onClose={() => setToast(null)} /> : null}
    </div>
  );
}
