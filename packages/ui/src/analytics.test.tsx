import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DonutBreakdownChart, PeakHourHeatmap, TrendAreaChart } from './components/analytics/BiCharts';

describe('@restropilot/ui Day 15 BI Charts', () => {
  it('renders TrendAreaChart and toggles accessible table view', () => {
    render(
      <TrendAreaChart
        data={[
          { label: 'Dec 27', value: 50000, previousValue: 40000, formattedValue: '₹500.00' },
          { label: 'Dec 28', value: 65000, previousValue: 55000, formattedValue: '₹650.00' },
        ]}
      />
    );
    const toggle = screen.getByRole('button', { name: /table view/i });
    fireEvent.click(toggle);
    expect(screen.getByText('₹500.00')).toBeInTheDocument();
  });

  it('renders DonutBreakdownChart and PeakHourHeatmap', () => {
    render(
      <>
        <DonutBreakdownChart
          centerLabel="Verified"
          centerValue="₹1,000.00"
          slices={[
            { label: 'Cash', value: 60000, formattedValue: '₹600.00' },
            { label: 'Direct UPI', value: 40000, formattedValue: '₹400.00' },
          ]}
        />
        <PeakHourHeatmap cells={[{ dayIndex: 0, hour: 20, orders: 14, revenuePaise: 700000 }]} />
      </>
    );
    expect(screen.getByText('₹1,000.00')).toBeInTheDocument();
    expect(screen.getByLabelText('Mon 20:00, 14 orders')).toBeInTheDocument();
  });
});
