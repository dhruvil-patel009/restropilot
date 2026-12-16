import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Loader,
  PageHeader,
  ThemeProvider,
  ThemeToggle,
} from './index';

describe('@restropilot/ui', () => {
  it('renders Button, Badge, Card, and Input', () => {
    render(
      <Card>
        <CardHeader>
          <CardTitle>RestroPilot Card</CardTitle>
        </CardHeader>
        <CardContent>
          <Badge variant="success">Day 1 Ready</Badge>
          <Input placeholder="Search tables" />
          <Button>Open Session</Button>
        </CardContent>
      </Card>
    );

    expect(screen.getByText('RestroPilot Card')).toBeInTheDocument();
    expect(screen.getByText('Day 1 Ready')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Search tables')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open Session' })).toBeInTheDocument();
  });

  it('renders PageHeader, EmptyState, Loader, and ThemeProvider', () => {
    render(
      <ThemeProvider defaultTheme="light">
        <PageHeader
          title="Restaurant Management Workspace"
          description="Scan. Order. Serve. Pay."
          actions={<ThemeToggle />}
        />
        <EmptyState title="No modules enabled yet" description="Day 1 foundation only." />
        <Loader label="Checking workspace" />
      </ThemeProvider>
    );

    expect(screen.getByText('Restaurant Management Workspace')).toBeInTheDocument();
    expect(screen.getByText('No modules enabled yet')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Checking workspace');
    expect(screen.getByRole('button', { name: /switch to dark theme/i })).toBeInTheDocument();
  });
});
