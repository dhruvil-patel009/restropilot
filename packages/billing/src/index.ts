import type { InvoiceStatus, PaymentMethod } from '@restropilot/types';

/**
 * Day 1 billing domain contracts.
 * Transactional invoicing and PDF generation will be implemented in a later phase.
 */
export const DEFAULT_CURRENCY = 'INR';

export interface BillingLineItemContract {
  name: string;
  quantity: number;
  unitPricePaise: number;
}

export interface InvoiceSummaryContract {
  invoiceNumber: string;
  status: InvoiceStatus;
  subtotalPaise: number;
  taxPaise: number;
  discountPaise: number;
  totalPaise: number;
  paymentMethod?: PaymentMethod;
}
