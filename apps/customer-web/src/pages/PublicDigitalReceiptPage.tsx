import * as React from 'react';
import { useParams } from 'react-router-dom';
import { Download, Printer, Receipt } from 'lucide-react';
import { fetchPublicReceiptByToken } from '@restropilot/api-client';
import { getSupabaseEnv } from '@restropilot/config';
import type { PublicDigitalReceiptPayload } from '@restropilot/types';
import {
  Button,
  EmptyState,
  ReceiptDocumentView,
  SkeletonLoader,
} from '@restropilot/ui';

export function PublicDigitalReceiptPage() {
  const { token = '' } = useParams<{ token: string }>();
  const env = getSupabaseEnv(import.meta.env);
  const [payload, setPayload] = React.useState<PublicDigitalReceiptPayload | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let active = true;
    setLoading(true);
    void fetchPublicReceiptByToken(env, token)
      .then((res) => {
        if (active) setPayload(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [env, token]);

  if (loading) {
    return (
      <div className="mx-auto max-w-md p-6">
        <SkeletonLoader lines={8} />
      </div>
    );
  }

  if (!payload || payload.status !== 'VALID' || !payload.invoiceNumber) {
    return (
      <div className="mx-auto max-w-md p-6">
        <EmptyState
          icon={<Receipt className="h-8 w-8" />}
          title={
            payload?.status === 'EXPIRED'
              ? 'This digital receipt link has expired'
              : 'Digital receipt unavailable'
          }
          description="For security, digital receipt tokens expire after a configured duration. Ask the restaurant desk to generate a fresh link."
        />
      </div>
    );
  }

  const taxDetails = (payload.taxes ?? []).map((t, idx) => ({
    id: `pub-tax-${idx}`,
    restaurantId: 'public',
    invoiceId: 'public',
    hsnSacCode: '996331',
    taxRateBps: t.taxRateBps,
    taxSupplyType: t.igstPaise > 0 ? ('INTER_STATE' as const) : ('INTRA_STATE' as const),
    taxablePaise: payload.subtotalPaise ?? 0,
    cgstPaise: t.cgstPaise,
    sgstPaise: t.sgstPaise,
    igstPaise: t.igstPaise,
    totalTaxPaise: t.totalTaxPaise,
  }));

  const cgstTotalPaise = taxDetails.reduce((s, t) => s + t.cgstPaise, 0);
  const sgstTotalPaise = taxDetails.reduce((s, t) => s + t.sgstPaise, 0);
  const igstTotalPaise = taxDetails.reduce((s, t) => s + t.igstPaise, 0);

  return (
    <div className="min-h-screen bg-slate-100 px-4 py-8 dark:bg-[#090E1A]">
      <div className="mx-auto max-w-2xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
          <h1 className="font-heading text-lg font-bold text-slate-900 dark:text-white">
            Digital Tax Receipt
          </h1>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" onClick={() => window.print()}>
              <Printer className="mr-1.5 h-3.5 w-3.5" />
              Print / Save PDF
            </Button>
            <Button size="sm" variant="outline" onClick={() => window.print()}>
              <Download className="mr-1.5 h-3.5 w-3.5" />
              PDF
            </Button>
          </div>
        </div>

        <ReceiptDocumentView
          restaurantName={payload.restaurantName || 'RestroPilot Partner Restaurant'}
          currency="INR"
          format="A4"
          showLogo
          showGstin
          showHsnSac={false}
          showCashierName={false}
          showTableLabel={Boolean(payload.tableLabel)}
          showUpiQrWhenUnpaid={false}
          invoice={{
            invoiceNumber: payload.invoiceNumber,
            status: 'FINALIZED',
            settlementStatus: payload.settlementStatus ?? 'PAID',
            billingMode: 'DINE_IN',
            tableLabelSnapshot: payload.tableLabel ?? null,
            cashierNameSnapshot: null,
            customerNameSnapshot: null,
            customerPhoneSnapshot: null,
            customerGstinSnapshot: null,
            taxSupplyType: igstTotalPaise > 0 ? 'INTER_STATE' : 'INTRA_STATE',
            gstEnabledSnapshot: Boolean(payload.gstin || (payload.taxPaise ?? 0) > 0),
            taxInclusiveSnapshot: false,
            supplierGstinSnapshot: payload.gstin ?? null,
            supplierLegalNameSnapshot: payload.restaurantName ?? null,
            supplierAddressSnapshot: payload.address ?? null,
            subtotalPaise: payload.subtotalPaise ?? 0,
            itemDiscountTotalPaise: 0,
            invoiceDiscountTotalPaise: 0,
            discountPaise: payload.discountPaise ?? 0,
            taxableSubtotalPaise: Math.max(
              0,
              (payload.subtotalPaise ?? 0) - (payload.discountPaise ?? 0)
            ),
            cgstTotalPaise,
            sgstTotalPaise,
            igstTotalPaise,
            taxPaise: payload.taxPaise ?? 0,
            serviceChargePaise: 0,
            roundOffPaise: payload.roundOffPaise ?? 0,
            totalPaise: payload.totalPaise ?? 0,
            paidPaise: payload.paidPaise ?? 0,
            refundedPaise: 0,
            outstandingPaise: payload.outstandingPaise ?? 0,
            upiUriSnapshot: null,
            finalizedAt: payload.issuedAt ?? null,
            issuedAt: payload.issuedAt ?? null,
            paidAt: payload.settlementStatus === 'PAID' ? payload.issuedAt ?? null : null,
            reprintCount: 0,
            items: (payload.items ?? []).map((it, idx) => ({
              id: `pub-item-${idx}`,
              restaurantId: 'public',
              invoiceId: 'public',
              orderItemId: null,
              menuItemId: null,
              itemNameSnapshot: it.itemName,
              variantNameSnapshot: it.variantName,
              addonsSummarySnapshot: [],
              hsnSacCode: '996331',
              taxRateBps: 0,
              taxInclusive: false,
              taxExempt: false,
              unitPricePaise: it.unitPricePaise,
              quantity: it.quantity,
              lineTotalPaise: it.netLineTotalPaise,
              grossLinePaise: it.unitPricePaise * it.quantity,
              itemDiscountPaise: 0,
              allocatedInvoiceDiscountPaise: 0,
              taxableValuePaise: it.netLineTotalPaise,
              cgstPaise: 0,
              sgstPaise: 0,
              igstPaise: 0,
              totalTaxPaise: 0,
              netLineTotalPaise: it.netLineTotalPaise,
              createdAt: payload.issuedAt ?? '',
            })),
            taxDetails,
          }}
        />
      </div>
    </div>
  );
}
