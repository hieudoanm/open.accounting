'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import { PiCheckCircle, PiPencilSimple } from 'react-icons/pi';

import type { AccountingState } from '@/lib/useAccounting';

export default function CompanyProfileCard({
  accounting,
}: {
  accounting: AccountingState;
}) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const company = accounting.data.company;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      accounting.updateCompanyProfile({
        name: String(form.get('name') ?? ''),
        taxCode: String(form.get('taxCode') ?? ''),
      });
      setEditing(false);
      setError(null);
      setNotice('Company profile updated.');
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Could not save the profile.'
      );
    }
  };

  return (
    <div className="card bg-base-100 border-base-300 border shadow-sm">
      <div className="card-body gap-3 p-5">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-black">Company profile</h2>
          {!editing ? (
            <button
              type="button"
              className="btn btn-ghost btn-xs ml-auto"
              onClick={() => {
                setEditing(true);
                setNotice(null);
              }}>
              <PiPencilSimple /> Edit
            </button>
          ) : null}
        </div>
        {notice && !editing ? (
          <output className="alert alert-success alert-soft text-xs">
            <PiCheckCircle className="size-4" />
            {notice}
          </output>
        ) : null}
        {editing ? (
          <form className="space-y-3" onSubmit={submit}>
            {error ? (
              <output className="alert alert-error alert-soft text-xs">
                {error}
              </output>
            ) : null}
            <label className="form-control block">
              <span className="label-text mb-1 text-xs font-bold">Name</span>
              <input
                name="name"
                className="input input-bordered input-sm w-full"
                defaultValue={company.name}
                required
              />
            </label>
            <label className="form-control block">
              <span className="label-text mb-1 text-xs font-bold">
                Tax code (10 or 13 digits)
              </span>
              <input
                name="taxCode"
                className="input input-bordered input-sm w-full font-mono"
                defaultValue={company.taxCode}
                required
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setEditing(false);
                  setError(null);
                }}>
                Cancel
              </button>
              <button type="submit" className="btn btn-neutral btn-sm">
                Save profile
              </button>
            </div>
          </form>
        ) : (
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-base-content/50">Name</dt>
              <dd className="font-semibold">{company.name}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-base-content/50">Tax code</dt>
              <dd className="font-mono">{company.taxCode}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-base-content/50">Currency</dt>
              <dd className="font-mono">{company.currency}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-base-content/50">Standard</dt>
              <dd>{company.accountingStandard}</dd>
            </div>
          </dl>
        )}
      </div>
    </div>
  );
}
