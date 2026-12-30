'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import { PiTrash, PiX } from 'react-icons/pi';

import type { AccountingState } from '@/lib/useAccounting';
import type { FixedAsset } from '@/lib/types';

export function NewAssetModal({
  accounting,
  onClose,
}: {
  accounting: AccountingState;
  onClose: () => void;
}) {
  const [error, setError] = useState<string | null>(null);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      accounting.saveFixedAsset({
        code: String(form.get('code') ?? ''),
        name: String(form.get('name') ?? ''),
        cost: Number.parseInt(String(form.get('cost') ?? ''), 10),
        usefulLifeMonths: Number.parseInt(
          String(form.get('usefulLifeMonths') ?? ''),
          10
        ),
      });
      onClose();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Could not create the asset.'
      );
    }
  };

  return (
    <div className="modal modal-open">
      <div className="modal-box max-w-lg">
        <div className="flex items-start justify-between">
          <h3 className="text-lg font-black">New fixed asset</h3>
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
              <span className="label-text mb-1 text-xs font-bold">Code</span>
              <input
                name="code"
                className="input input-bordered input-sm w-full font-mono"
                placeholder="FA-003"
                required
              />
            </label>
            <label className="form-control">
              <span className="label-text mb-1 text-xs font-bold">
                Useful life (months)
              </span>
              <input
                name="usefulLifeMonths"
                type="number"
                min={1}
                max={600}
                step={1}
                className="input input-bordered input-sm w-full"
                required
              />
            </label>
          </div>
          <label className="form-control block">
            <span className="label-text mb-1 text-xs font-bold">Name</span>
            <input
              name="name"
              className="input input-bordered input-sm w-full"
              required
            />
          </label>
          <label className="form-control block">
            <span className="label-text mb-1 text-xs font-bold">
              Cost (integer đồng)
            </span>
            <input
              name="cost"
              type="number"
              min={1}
              step={1}
              className="input input-bordered input-sm w-full"
              required
            />
          </label>
          <p className="text-base-content/50 text-xs">
            Acquisition cost is recorded through payment or journal documents;
            this register tracks depreciation and disposal. New assets start
            with zero elapsed months.
          </p>
          <div className="modal-action">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-neutral btn-sm">
              Create asset
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function DisposeAssetButton({
  asset,
  onDispose,
}: {
  asset: FixedAsset;
  onDispose: (assetId: string) => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const disposed = (asset.status ?? 'active') === 'disposed';
  if (disposed) {
    return <span className="badge badge-error badge-soft">disposed</span>;
  }
  return (
    <button
      type="button"
      className={`btn btn-xs ${confirming ? 'btn-warning' : 'btn-outline'}`}
      aria-label={
        confirming
          ? `Confirm disposal of ${asset.code}`
          : `Dispose ${asset.code}`
      }
      onClick={() => {
        if (!confirming) {
          setConfirming(true);
          return;
        }
        setConfirming(false);
        onDispose(asset.id);
      }}
      onBlur={() => setConfirming(false)}>
      <PiTrash />
      {confirming ? 'Confirm' : 'Dispose'}
    </button>
  );
}
