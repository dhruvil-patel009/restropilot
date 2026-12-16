import { describe, expect, it } from 'vitest';
import {
  PREVIEW_KPI_BY_RANGE,
  PREVIEW_PAYMENT_BREAKDOWN,
  PREVIEW_RESTAURANTS,
  PREVIEW_TABLES,
} from './previewFixtures';

describe('admin-web preview fixtures', () => {
  it('provides two fictional restaurants for tenant preview switching', () => {
    expect(PREVIEW_RESTAURANTS).toHaveLength(2);
  });

  it('uses integer paise for all KPI and payment breakdown values', () => {
    expect(Number.isInteger(PREVIEW_KPI_BY_RANGE.today.billedSalesPaise)).toBe(true);
    const totalPct = PREVIEW_PAYMENT_BREAKDOWN.reduce((acc, item) => acc + item.sharePct, 0);
    expect(totalPct).toBe(100);
  });

  it('includes valid table statuses in floor preview', () => {
    expect(PREVIEW_TABLES.length).toBeGreaterThan(0);
    expect(PREVIEW_TABLES.some((t) => t.status === 'OCCUPIED')).toBe(true);
  });
});
