import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ImportClaimPhone } from './import-claim-phone';
import { ApiError, rpc } from '@/lib/rpc';

vi.mock('@/lib/rpc', async (original) => ({ ...await original<typeof import('@/lib/rpc')>(), rpc: vi.fn() }));
vi.mock('@/components/ui/sonner', () => ({ toast: { success: vi.fn() } }));
const account = { userId: 'artist-id', instagramHandle: 'artist', username: 'artist', claimPhone: '+000123456789', claimed: false };

function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(<QueryClientProvider client={client}><ImportClaimPhone userId={account.userId} /></QueryClientProvider>);
}

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('import account claim', () => {
  it('requires a real number and an audit reason before replacing a placeholder', async () => {
    vi.mocked(rpc).mockResolvedValueOnce(account).mockResolvedValueOnce({ ...account, claimPhone: '+919980118729' });
    show();
    await screen.findByText('Awaiting real phone number');
    const input = screen.getByLabelText('Professional’s real phone number');
    const update = screen.getByRole('button', { name: 'Update claim phone' });
    fireEvent.change(input, { target: { value: '+000999999999' } });
    expect((update as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(input, { target: { value: '+919980118729' } });
    fireEvent.click(update);
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Update claim phone' }));
    await screen.findByText('A reason is required.');
    expect(rpc).toHaveBeenCalledTimes(1);
    fireEvent.change(within(dialog).getByLabelText('Reason'), { target: { value: 'Professional provided their real phone' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Update claim phone' }));
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('/professional-migrations/claim-phone', {
      userId: account.userId, expectedClaimPhone: account.claimPhone, claimPhone: '+919980118729',
      reason: 'Professional provided their real phone', requestId: expect.any(String),
    }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('does not offer phone editing after the professional claims the account', async () => {
    vi.mocked(rpc).mockResolvedValue({ ...account, claimed: true, claimPhone: '+919980118729' });
    show();
    await screen.findByText('Claimed by professional');
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Update claim phone' })).toBeNull();
  });

  it('hides claim controls for ordinary accounts', async () => {
    vi.mocked(rpc).mockRejectedValue(new ApiError('Not found', 404));
    show();
    await waitFor(() => expect(rpc).toHaveBeenCalledOnce());
    expect(screen.queryByText('Account claim')).toBeNull();
  });
});
