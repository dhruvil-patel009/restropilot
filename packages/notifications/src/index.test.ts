import { describe, expect, it } from 'vitest';
import {
  buildWhatsAppReceiptShareUrl,
  computeNextRetryDelayMs,
  evaluateDeliveryFailure,
  isWithinQuietHours,
  MockEmailProvider,
  renderTemplateString,
  resolveEligibleRecipients,
  shouldSuppressByCooldown,
  validateAutomationRule,
  validateTemplateText,
} from './index';

describe('@restropilot/notifications Day 16 Engine', () => {
  it('resolves authorized recipients, prevents unverified payment alerts, and isolates tenants', () => {
    const candidates = [
      { userId: 'u1', restaurantId: 'r1', role: 'WAITER' as const, isActive: true, assignedTableIds: ['t1'] },
      { userId: 'u2', restaurantId: 'r1', role: 'KITCHEN_STAFF' as const, isActive: true },
      { userId: 'u3', restaurantId: 'r1', role: 'CASHIER' as const, isActive: true },
      { userId: 'u4', restaurantId: 'r2', role: 'RESTAURANT_ADMIN' as const, isActive: true },
    ];

    // Unverified UPI payment must yield zero recipients
    expect(
      resolveEligibleRecipients({
        restaurantId: 'r1',
        eventType: 'PAYMENT_CONFIRMED',
        paymentVerified: false,
        candidates,
      })
    ).toHaveLength(0);

    // Verified payment notifies Cashier only (never Kitchen/Waiter or Restaurant B)
    const paidRecipients = resolveEligibleRecipients({
      restaurantId: 'r1',
      eventType: 'PAYMENT_CONFIRMED',
      paymentVerified: true,
      candidates,
    });
    expect(paidRecipients.map((r) => r.userId)).toEqual(['u3']);

    // Waiter request on t1 targets assigned waiter u1
    const waiterRecipients = resolveEligibleRecipients({
      restaurantId: 'r1',
      eventType: 'SERVICE_REQUEST_CREATED',
      tableId: 't1',
      candidates,
    });
    expect(waiterRecipients.map((r) => r.userId)).toEqual(['u1']);
  });

  it('validates template placeholders and escapes HTML safely', () => {
    expect(validateTemplateText('Order {{order_number}} ready at {{table_number}}').valid).toBe(true);
    expect(validateTemplateText('<script>alert(1)</script>').valid).toBe(false);
    expect(validateTemplateText('Unknown {{secret_key}}').valid).toBe(false);

    const rendered = renderTemplateString(
      'Hi {{restaurant_name}}, Order {{order_number}}',
      { restaurant_name: '<b>Orbit</b>', order_number: 'ORD-101' },
      { htmlEscape: true }
    );
    expect(rendered).toBe('Hi &lt;b&gt;Orbit&lt;/b&gt;, Order ORD-101');
  });

  it('validates automation rules, cooldown suppression, and overnight quiet hours', () => {
    expect(
      validateAutomationRule({
        name: 'Food Ready -> Waiter',
        triggerEvent: 'ORDER_READY',
        recipientStrategy: 'ASSIGNED_WAITER',
        channel: 'WEB_PUSH',
        delaySeconds: 0,
        cooldownSeconds: 60,
      }).valid
    ).toBe(true);

    expect(
      validateAutomationRule({
        name: 'Bad Rule',
        triggerEvent: 'UNKNOWN_EVENT',
        recipientStrategy: 'ASSIGNED_WAITER',
        channel: 'IN_APP',
        delaySeconds: 0,
        cooldownSeconds: 0,
      }).valid
    ).toBe(false);

    const now = new Date('2026-12-28T18:00:00Z'); // 23:30 IST
    expect(shouldSuppressByCooldown('2026-12-28T17:59:30Z', 60, now)).toBe(true);
    expect(isWithinQuietHours('22:00', '07:00', 'Asia/Kolkata', now)).toBe(true);
  });

  it('computes exponential backoff, dead-letter transitions, mock email, and WhatsApp share URL', async () => {
    expect(computeNextRetryDelayMs(0, 1000)).toBe(1000);
    expect(computeNextRetryDelayMs(1, 1000)).toBe(4000);

    const retry = evaluateDeliveryFailure({ retryCount: 0, maxRetries: 3 });
    expect(retry.nextStatus).toBe('RETRY_SCHEDULED');

    const dead = evaluateDeliveryFailure({ retryCount: 3, maxRetries: 3 });
    expect(dead.nextStatus).toBe('DEAD_LETTER');

    const email = new MockEmailProvider();
    expect(email.isConfigured).toBe(false);
    const res = await email.send({ to: 'owner@orbit.local', subject: 'Daily', html: '<p>Hi</p>', text: 'Hi' });
    expect(res.accepted).toBe(true);

    const wa = buildWhatsAppReceiptShareUrl({
      restaurantName: 'Orbit Bistro',
      invoiceNumber: 'INV-001',
      receiptUrl: 'https://restropilot.app/receipt/abc',
    });
    expect(wa).toContain('https://wa.me/?text=');
    expect(wa).toContain('INV-001');
  });
});
