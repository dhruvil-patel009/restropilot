import { QrCode, Receipt } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, StatusBadge } from '@restropilot/ui';

/**
 * Restricted secondary Customer-Facing Bill Display (/display/bill).
 * Exposes zero administrative navigation, zero staff records, and zero other customer records.
 */
export function CustomerBillDisplayPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-6 text-foreground">
      <Card className="w-full max-w-md border-primary/30 shadow-elevated">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/15 text-primary">
            <Receipt className="h-6 w-6" />
          </div>
          <CardTitle className="font-heading text-xl">RestroPilot Customer Display</CardTitle>
          <div className="mt-1 flex justify-center">
            <StatusBadge label="Awaiting Active Bill" tone="info" />
          </div>
        </CardHeader>
        <CardContent className="space-y-4 text-center text-xs text-muted-foreground">
          <div className="mx-auto flex h-36 w-36 items-center justify-center rounded-xl border border-dashed bg-muted/30">
            <QrCode className="h-14 w-14 text-primary/60" />
          </div>
          <p>
            When a cashier locks a table invoice and displays the Direct Merchant UPI QR, the order summary, payable amount, and payment verification status appear here.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
