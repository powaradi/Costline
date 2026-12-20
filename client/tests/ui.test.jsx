import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { Button, CommandPalette, ConfirmDialog, Field, Input, Table } from '../src/components/ui';
import { ThemeProvider, useTheme } from '../src/hooks/use-theme';

describe('UI System Core Components', () => {
  it('renders Button variants, disabled state, and 4-block loading state', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();

    const { rerender } = render(
      <Button variant="primary" onClick={onClick}>
        Save Cost
      </Button>
    );

    const btn = screen.getByRole('button', { name: 'Save Cost' });
    expect(btn).toBeEnabled();
    await user.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(
      <Button variant="danger" disabled onClick={onClick}>
        Save Cost
      </Button>
    );
    expect(screen.getByRole('button', { name: 'Save Cost' })).toBeDisabled();

    rerender(
      <Button variant="secondary" loading onClick={onClick}>
        Save Cost
      </Button>
    );
    const loadingBtn = screen.getByRole('button', { name: /Save Cost/i });
    expect(loadingBtn).toBeDisabled();
    expect(loadingBtn).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument();
  });

  it('displays Field label and accessible error message with aria-invalid', () => {
    render(
      <Field label="Amount (INR)" required error="Amount must be greater than 0">
        {(a11y) => <Input {...a11y} placeholder="100.00" />}
      </Field>
    );

    const input = screen.getByLabelText(/Amount \(INR\)/i);
    const alert = screen.getByRole('alert');

    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAttribute('aria-describedby', alert.id);
    expect(alert).toHaveTextContent('Amount must be greater than 0');
  });

  it('supports CommandPalette keyboard search, ArrowDown, Enter, and Escape', async () => {
    const user = userEvent.setup();
    const goOverview = vi.fn();
    const addCost = vi.fn();

    function PaletteHarness() {
      const [open, setOpen] = useState(true);
      return (
        <CommandPalette
          open={open}
          onClose={() => setOpen(false)}
          commands={[
            { id: '1', label: 'Go to Overview', group: 'Page', onSelect: goOverview },
            { id: '2', label: 'Add Cost Entry', group: 'Action', onSelect: addCost },
          ]}
        />
      );
    }

    render(<PaletteHarness />);

    const searchInput = screen.getByRole('textbox', { name: /Search pages and actions/i });
    await user.click(searchInput);
    await user.keyboard('{ArrowDown}{Enter}');

    expect(addCost).toHaveBeenCalledTimes(1);
    expect(goOverview).not.toHaveBeenCalled();

    // Re-render open and press Escape to close
    function EscHarness() {
      const [open, setOpen] = useState(true);
      return (
        <div>
          <span data-testid="state">{open ? 'open' : 'closed'}</span>
          <CommandPalette
            open={open}
            onClose={() => setOpen(false)}
            commands={[{ id: '1', label: 'Go to Overview', group: 'Page', onSelect: goOverview }]}
          />
        </div>
      );
    }

    render(<EscHarness />);
    expect(screen.getByTestId('state')).toHaveTextContent('open');
    const secondInput = screen.getByRole('textbox', { name: /Search pages and actions/i });
    await user.click(secondInput);
    await user.keyboard('{Escape}');
    expect(screen.getByTestId('state')).toHaveTextContent('closed');
  });

  it('toggles theme on data-theme attribute and persists choice in localStorage', async () => {
    const user = userEvent.setup();
    window.localStorage.clear();

    function ThemeHarness() {
      const { theme, toggleTheme } = useTheme();
      return (
        <button type="button" onClick={toggleTheme}>
          Current: {theme}
        </button>
      );
    }

    render(
      <ThemeProvider>
        <ThemeHarness />
      </ThemeProvider>
    );

    const toggleBtn = screen.getByRole('button', { name: /Current: light/i });
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');

    await user.click(toggleBtn);
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(window.localStorage.getItem('costline-theme')).toBe('dark');
    expect(toggleBtn).toHaveTextContent('Current: dark');
  });

  it('supports ConfirmDialog actions and Table sorting + row click', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const onClose = vi.fn();
    const onSort = vi.fn();
    const onRowClick = vi.fn();

    render(
      <div>
        <ConfirmDialog
          open
          onClose={onClose}
          title="Delete Record"
          message="Confirm permanent removal?"
          confirmLabel="Delete now"
          onConfirm={onConfirm}
        />
        <Table
          caption="Sample costs"
          sortKey="amount"
          sortDir="desc"
          onSort={onSort}
          onRowClick={onRowClick}
          columns={[
            { key: 'service', label: 'Service' },
            { key: 'amount', label: 'Amount', sortable: true, align: 'right' },
          ]}
          data={[{ id: 'r1', service: 'EC2', amount: 1200 }]}
        />
      </div>
    );

    await user.click(screen.getByRole('button', { name: 'Delete now' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Amount' }));
    expect(onSort).toHaveBeenCalledWith('amount');

    await user.click(screen.getByText('EC2'));
    expect(onRowClick).toHaveBeenCalledWith({ id: 'r1', service: 'EC2', amount: 1200 });
  });
});
