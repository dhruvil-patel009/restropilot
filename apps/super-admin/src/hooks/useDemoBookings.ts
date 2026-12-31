import * as React from 'react';
import type { DemoBookingRecord } from '@restropilot/types';
import {
  fetchAllDemoBookingsForAnalytics,
  fetchDemoBookings,
  fetchPendingBookingsBadgeCount,
  type DemoBookingFilters,
} from '../services/demoBookingsService';

export function useDemoBookingsList(filters: DemoBookingFilters) {
  const [items, setItems] = React.useState<DemoBookingRecord[]>([]);
  const [total, setTotal] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const filterKey = JSON.stringify(filters);

  const reload = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const parsed = JSON.parse(filterKey) as DemoBookingFilters;
      const res = await fetchDemoBookings(parsed);
      setItems(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load bookings');
    } finally {
      setLoading(false);
    }
  }, [filterKey]);

  React.useEffect(() => {
    void reload();
  }, [reload]);

  return { items, total, loading, error, reload };
}

export function useAllDemoBookingsAnalytics() {
  const [rows, setRows] = React.useState<DemoBookingRecord[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const reload = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAllDemoBookingsForAnalytics();
      setRows(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load analytics');
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void reload();
  }, [reload]);

  return { rows, loading, error, reload };
}

export function usePendingDemoBookingsCount() {
  const [count, setCount] = React.useState<number>(0);

  React.useEffect(() => {
    let active = true;
    const load = async () => {
      const n = await fetchPendingBookingsBadgeCount();
      if (active) setCount(n);
    };
    void load();
    const timer = window.setInterval(() => {
      void load();
    }, 60_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  return count;
}
