'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import { PiX } from 'react-icons/pi';

import type { AccountingState } from '@/lib/useAccounting';
import { formatVnd } from '@/lib/accounting';

export default function OpeningBalanceModal({
  accounting,
  onClose,
  onCreated,
}: {
  accounting: AccountingState;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const balanceAccounts = accounting.data.accounts.filter(
    (account) =>
      account.category === 'asset' ||
      account.category === 'liability' ||
      account.category === 'equity'
  );
  const parsed = balanceAccounts.map((account) => ({
    account,
    amount: Number.parseInt(amounts[account.code] ?? '', 10) || 0,
  }));
  const debitTotal = parsed
    .filter((row) => row.account.normalSide === 'debit')
    .reduce((total, row) => total + row.amount, 0);
  const creditTotal = parsed
    .filter((row) => row.account.normalSide === 'credit')
    .reduce((total, row) => total + row.amount, 0);
  const balanced = debitTotal === creditTotal && debitTotal > 0;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      accounting.createOpeningBalanceDocument({
        date: String(form.get('date') ?? ''),
        description: String(form.get('description') ?? ''),
        amounts: parsed
          .filter((row) => row.amount > 0)
          .map((row) => ({
            accountCode: row.account.code,
            amount: row.amount,
          })),
      });
      onCreated();
      onClose();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Could not create the opening balance document.'
      );
    }
  };

  return (
    <div className="modal modal-open">
      <div className="modal-box max-w-2xl">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-lg font-black">Opening balances</h3>
            <p className="text-base-content/50 mt-1 text-sm">
              Enter opening amounts in each account&apos;s normal direction.
              Debit-normal and credit-normal totals must match before the
              document can enter the approval queue.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm btn-square"
            aria-label="Close"
            onClick={onClose}>
            <PiX />
          </button>
        </div>
        {error ? (
          <output className="alert alert-error alert-soft mt-3 text-sm">
            {error}
          </output>
        ) : null}
        <form className="mt-4 space-y-3" onSubmit={submit}>
          <div className="grid grid-cols-2 gap-3">
            <label className="form-control">
              <span className="label-text mb-1 text-xs font-bold">
                Opening date
              </span>
              <input
                name="date"
                type="date"
                className="input input-bordered input-sm w-full"
                required
              />
            </label>
            <label className="form-control">
              <span className="label-text mb-1 text-xs font-bold">
                Description
              </span>
              <input
                name="description"
                className="input input-bordered input-sm w-full"
                placeholder="Migration from prior system"
              />
            </label>
          </div>
          <div className="border-base-200 max-h-72 overflow-y-auto rounded-lg border">
            <table className="table-sm table">
              <thead className="bg-base-100 sticky top-0">
                <tr>
                  <th>Account</th>
                  <th>Direction</th>
                  <th className="text-right">Opening amount (đồng)</th>
                </tr>
              </thead>
              <tbody>
                {parsed.map(({ account, amount }) => (
                  <tr key={account.code}>
                    <td>
                      <span className="font-mono font-bold">
                        {account.code}
                      </span>{' '}
                      {account.name}
                    </td>
                    <td>
                      <span className="badge badge-ghost badge-xs">
                        {account.normalSide}
                      </span>
                    </td>
                    <td className="text-right">
                      <input
                        type="number"
                        min={0}
                        step={1}
                        aria-label={`Opening amount for ${account.code}`}
                        className="input input-bordered input-xs w-36 text-right font-mono"
                        value={amounts[account.code] ?? ''}
                        onChange={(event) =>
                          setAmounts((current) => ({
                            ...current,
                            [account.code]: event.target.value,
                          }))
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="bg-base-200/60 flex flex-wrap items-center justify-between gap-3 rounded-lg p-3 text-sm">
            <span>
              Debit-normal{' '}
              <span className="font-mono font-bold">
                {formatVnd(debitTotal)}
              </span>
            </span>
            <span>
              Credit-normal{' '}
              <span className="font-mono font-bold">
                {formatVnd(creditTotal)}
              </span>
            </span>
            <span
              className={
                balanced ? 'badge badge-success' : 'badge badge-warning'
              }>
              {balanced
                ? 'balanced'
                : `difference ${formatVnd(Math.abs(debitTotal - creditTotal))}`}
            </span>
          </div>
          <div className="modal-action">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-neutral btn-sm"
              disabled={!balanced}>
              Queue opening balances
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
