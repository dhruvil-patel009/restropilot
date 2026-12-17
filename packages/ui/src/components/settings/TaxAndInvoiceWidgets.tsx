import { PreferenceToggle } from './PreferenceControls';

export interface TaxSettingsFormValues {
  gstEnabled: boolean;
  gstin: string;
  gstLegalName: string;
  gstRegisteredAddress: string;
  taxRateBps: number;
  serviceChargeBps: number;
  taxInclusive: boolean;
}

export interface TaxSettingsFormProps {
  values: TaxSettingsFormValues;
  disabled?: boolean;
  onChange: (next: TaxSettingsFormValues) => void;
}

export function TaxSettingsForm({ values, disabled = false, onChange }: TaxSettingsFormProps) {
  const set = <K extends keyof TaxSettingsFormValues>(key: K, val: TaxSettingsFormValues[K]) => {
    onChange({ ...values, [key]: val });
  };

  return (
    <div className="space-y-4">
      <PreferenceToggle
        label="Enable GST Details"
        description="Configure GSTIN and registered business details for future invoice formatting."
        checked={values.gstEnabled}
        disabled={disabled}
        onChange={(checked) => set('gstEnabled', checked)}
      />

      {values.gstEnabled ? (
        <div className="grid gap-3 rounded-xl border bg-background p-4 sm:grid-cols-2">
          <div>
            <label className="text-xs font-semibold">GSTIN (15-character)</label>
            <input
              type="text"
              value={values.gstin}
              disabled={disabled}
              onChange={(e) => set('gstin', e.target.value.toUpperCase())}
              placeholder="24ABCDE1234F1Z5"
              className="mt-1 h-9 w-full rounded-md border bg-card px-3 font-mono text-xs"
            />
          </div>
          <div>
            <label className="text-xs font-semibold">Registered Legal Name</label>
            <input
              type="text"
              value={values.gstLegalName}
              disabled={disabled}
              onChange={(e) => set('gstLegalName', e.target.value)}
              className="mt-1 h-9 w-full rounded-md border bg-card px-3 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-semibold">Registered Address</label>
            <input
              type="text"
              value={values.gstRegisteredAddress}
              disabled={disabled}
              onChange={(e) => set('gstRegisteredAddress', e.target.value)}
              className="mt-1 h-9 w-full rounded-md border bg-card px-3 text-sm"
            />
          </div>
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="text-xs font-semibold">Default Tax Rate (Basis Points, 500 = 5.00%)</label>
          <input
            type="number"
            min={0}
            max={10000}
            value={values.taxRateBps}
            disabled={disabled}
            onChange={(e) => set('taxRateBps', Number(e.target.value))}
            className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
          />
        </div>
        <div>
          <label className="text-xs font-semibold">Service Charge (Basis Points, 0 = 0.00%)</label>
          <input
            type="number"
            min={0}
            max={10000}
            value={values.serviceChargeBps}
            disabled={disabled}
            onChange={(e) => set('serviceChargeBps', Number(e.target.value))}
            className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
          />
        </div>
      </div>

      <PreferenceToggle
        label="Tax-Inclusive Menu Pricing"
        description="When enabled, listed dish prices already include applicable tax."
        checked={values.taxInclusive}
        disabled={disabled}
        onChange={(checked) => set('taxInclusive', checked)}
      />
    </div>
  );
}

export interface InvoicePreviewProps {
  restaurantName: string;
  invoicePrefix: string;
  receiptHeader?: string;
  receiptFooter?: string;
  thankYouMessage?: string;
  showLogo: boolean;
  showContact: boolean;
  showTax: boolean;
  paperSize: '58mm' | '80mm';
  gstin?: string;
  contactPhone?: string;
}

export function InvoicePreview({
  restaurantName,
  invoicePrefix,
  receiptHeader,
  receiptFooter,
  thankYouMessage,
  showLogo,
  showContact,
  showTax,
  paperSize,
  gstin,
  contactPhone,
}: InvoicePreviewProps) {
  return (
    <div
      className={`mx-auto rounded-xl border bg-white p-4 font-mono text-xs text-slate-900 shadow-subtle ${
        paperSize === '58mm' ? 'max-w-[260px]' : 'max-w-[330px]'
      }`}
    >
      <div className="mb-2 rounded bg-amber-100 px-2 py-1 text-center text-[10px] font-bold text-amber-900">
        SAMPLE PREVIEW ({paperSize}) — NOT A LIVE INVOICE
      </div>
      <div className="border-b border-dashed border-slate-300 pb-2 text-center">
        {showLogo ? <p className="text-[10px] text-emerald-700">[LOGO]</p> : null}
        <p className="text-sm font-bold">{restaurantName}</p>
        {receiptHeader ? <p className="text-[11px]">{receiptHeader}</p> : null}
        {showContact && contactPhone ? <p className="text-[10px]">Tel: {contactPhone}</p> : null}
        {showTax && gstin ? <p className="text-[10px]">GSTIN: {gstin}</p> : null}
      </div>
      <div className="space-y-1 border-b border-dashed border-slate-300 py-2 text-[11px]">
        <div className="flex justify-between">
          <span>Invoice: {invoicePrefix}-0001</span>
          <span>Table T-01</span>
        </div>
        <div className="flex justify-between">
          <span>1x Sample Dish</span>
          <span>280.00</span>
        </div>
        {showTax ? (
          <div className="flex justify-between text-slate-600">
            <span>Tax (Sample)</span>
            <span>14.00</span>
          </div>
        ) : null}
        <div className="flex justify-between font-bold">
          <span>Total</span>
          <span>294.00</span>
        </div>
      </div>
      <div className="pt-2 text-center text-[10px] text-slate-600">
        {thankYouMessage ? <p className="font-semibold text-slate-800">{thankYouMessage}</p> : null}
        {receiptFooter ? <p className="mt-0.5">{receiptFooter}</p> : null}
      </div>
    </div>
  );
}
