// @vitest-environment jsdom
import '@/test/setup-dom';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';

function setup(props: Partial<React.ComponentProps<typeof ConfirmDialog>> = {}) {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  const user = userEvent.setup();
  const view = render(
    <ConfirmDialog
      open
      title="Delete this entry?"
      description="This can't be undone."
      onConfirm={onConfirm}
      onCancel={onCancel}
      {...props}
    />
  );
  return { onConfirm, onCancel, user, ...view };
}

describe('ConfirmDialog', () => {
  it('renders nothing while closed', () => {
    setup({ open: false });
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('is an accessible alert dialog with a title and a description', () => {
    setup();
    const dialog = screen.getByRole('alertdialog', { name: 'Delete this entry?' });
    expect(dialog).toHaveAccessibleDescription("This can't be undone.");
    expect(dialog).toHaveAttribute('aria-modal', 'true');
  });

  it('puts the focus on the SAFE button, not on the destructive one', () => {
    setup();
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
  });

  it('confirm and cancel call their own handlers only', async () => {
    const { user, onConfirm, onCancel } = setup();
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('Escape cancels', async () => {
    const { user, onCancel, onConfirm } = setup();
    await user.keyboard('{Escape}');
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('a click on the dark backdrop cancels, a click inside the dialog does not', async () => {
    const { user, onCancel } = setup();
    const dialog = screen.getByRole('alertdialog');

    await user.click(screen.getByText("This can't be undone."));
    expect(onCancel).not.toHaveBeenCalled();

    await user.click(dialog.parentElement!);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('while loading: nothing can close it and the confirm button shows progress', async () => {
    const { user, onCancel, onConfirm } = setup({ isLoading: true });

    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('alertdialog').parentElement!);
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onCancel).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    const confirm = screen.getByRole('button', { name: 'Loading...' });
    expect(confirm).toBeDisabled();
    await user.click(confirm);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('uses custom button labels', () => {
    setup({ confirmLabel: 'Yes, remove', cancelLabel: 'Keep it' });
    expect(screen.getByRole('button', { name: 'Yes, remove' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Keep it' })).toBeInTheDocument();
  });

  it('stops listening to Escape once closed', async () => {
    const { user, onCancel, rerender } = setup();
    rerender(
      <ConfirmDialog open={false} title="t" description="d" onConfirm={() => {}} onCancel={onCancel} />
    );
    await user.keyboard('{Escape}');
    expect(onCancel).not.toHaveBeenCalled();
  });
});
