'use client';

import { useState } from 'react';
import { PiPlus, PiRepeat, PiTrash } from 'react-icons/pi';

import { dueRecurringTemplates, formatVnd } from '@/lib/accounting';
import type { AccountingState } from '@/lib/useAccounting';
import type {
  RecurringDocumentType,
  RecurringTemplateInput,
  WorkspaceData,
} from '@/lib/types';

function Card({ children }: { children: React.ReactNode }) {
  return (
    <div className="card bg-base-100 border-base-300 border shadow-sm">
      <div className="card-body gap-3 p-5">{children}</div>
    </div>
  );
}

const TYPE_LABELS: Record<RecurringDocumentType, string> = {
  receipt: 'Receipt',
  payment: 'Payment',
  journal: 'Journal',
};

function TemplateForm({
  data,
  initial,
  onSave,
  onClose,
}: {
  data: WorkspaceData;
  initial?: RecurringTemplateInput & { id?: string };
  onSave: (input: RecurringTemplateInput, id?: string) => void;
  onClose: () => void;
}) {
  const [label, setLabel] = useState(initial?.label ?? '');
  const [type, setType] = useState<RecurringDocumentType>(
    initial?.type ?? 'payment'
  );
  const [description, setDescription] = useState(initial?.description ?? '');
  const [amount, setAmount] = useState(
    initial?.amount ? String(initial.amount) : ''
  );
  const [debitAccount, setDebitAccount] = useState(
    initial?.debitAccount ?? '642'
  );
  const [creditAccount, setCreditAccount] = useState(
    initial?.creditAccount ?? '112'
  );
  const [nextDate, setNextDate] = useState(
    initial?.nextDate ?? new Date().toISOString().slice(0, 10)
  );
  const [error, setError] = useState('');
  return (
    <form
      className="border-base-300 mt-3 grid gap-2 rounded-xl border p-3 md:grid-cols-3"
      onSubmit={(event) => {
        event.preventDefault();
        try {
          onSave(
            {
              label,
              type,
              description,
              amount: Number(amount),
              debitAccount,
              creditAccount,
              nextDate,
            },
            initial?.id
          );
          onClose();
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : String(cause));
        }
      }}>
      <label className="form-control">
        <span className="label-text mb-1 text-xs font-bold">Label</span>
        <input
          className="input input-sm input-bordered"
          value={label}
          onChange={(event) => setLabel(event.target.value)}
          aria-label="Template label"
        />
      </label>
      <label className="form-control">
        <span className="label-text mb-1 text-xs font-bold">Type</span>
        <select
          className="select select-sm select-bordered"
          value={type}
          onChange={(event) =>
            setType(event.target.value as RecurringDocumentType)
          }
          aria-label="Template type">
          {Object.entries(TYPE_LABELS).map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </select>
      </label>
      <label className="form-control">
        <span className="label-text mb-1 text-xs font-bold">
          Amount (integer đồng)
        </span>
        <input
          className="input input-sm input-bordered"
          inputMode="numeric"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          aria-label="Template amount"
        />
      </label>
      <label className="form-control">
        <span className="label-text mb-1 text-xs font-bold">Debit account</span>
        <select
          className="select select-sm select-bordered"
          value={debitAccount}
          onChange={(event) => setDebitAccount(event.target.value)}
          aria-label="Template debit account">
          {data.accounts.map((account) => (
            <option key={account.code} value={account.code}>
              {account.code} · {account.name}
            </option>
          ))}
        </select>
      </label>
      <label className="form-control">
        <span className="label-text mb-1 text-xs font-bold">
          Credit account
        </span>
        <select
          className="select select-sm select-bordered"
          value={creditAccount}
          onChange={(event) => setCreditAccount(event.target.value)}
          aria-label="Template credit account">
          {data.accounts.map((account) => (
            <option key={account.code} value={account.code}>
              {account.code} · {account.name}
            </option>
          ))}
        </select>
      </label>
      <label className="form-control">
        <span className="label-text mb-1 text-xs font-bold">Next due date</span>
        <input
          type="date"
          className="input input-sm input-bordered"
          value={nextDate}
          onChange={(event) => setNextDate(event.target.value)}
          aria-label="Template next date"
        />
      </label>
      <label className="form-control md:col-span-3">
        <span className="label-text mb-1 text-xs font-bold">Description</span>
        <input
          className="input input-sm input-bordered"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          aria-label="Template description"
        />
      </label>
      {error ? (
        <p className="text-error text-xs md:col-span-3">{error}</p>
      ) : null}
      <div className="flex gap-2 md:col-span-3">
        <button type="submit" className="btn btn-primary btn-sm">
          Save template
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={onClose}>
          Cancel
        </button>
      </div>
    </form>
  );
}

export default function RecurringDocumentsCard({
  data,
  accounting,
}: {
  data: WorkspaceData;
  accounting: AccountingState;
}) {
  const [formOpen, setFormOpen] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const today = new Date().toISOString().slice(0, 10);
  const due = dueRecurringTemplates(data, today);
  const templates = [...data.recurringTemplates].sort((left, right) =>
    left.nextDate.localeCompare(right.nextDate)
  );
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-black">
            <PiRepeat /> Recurring documents
          </h2>
          <p className="text-base-content/50 mt-1 text-sm">
            Monthly templates generate draft documents on their due date; drafts
            enter the normal approval workflow.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {due.length > 0 ? (
            <span className="badge badge-warning">{due.length} due</span>
          ) : (
            <span className="badge badge-ghost">nothing due</span>
          )}
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={due.length === 0}
            onClick={() => {
              try {
                const count = accounting.generateRecurringDocuments();
                setFeedback(
                  count > 0
                    ? `Generated ${count} draft document(s).`
                    : 'No due templates.'
                );
                setError('');
              } catch (cause) {
                setError(
                  cause instanceof Error ? cause.message : String(cause)
                );
              }
            }}>
            Generate due documents
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => setFormOpen((open) => !open)}>
            <PiPlus /> New template
          </button>
        </div>
      </div>
      {feedback ? (
        <p className="text-success mt-2 text-xs">{feedback}</p>
      ) : null}
      {error ? <p className="text-error mt-2 text-xs">{error}</p> : null}
      {formOpen ? (
        <TemplateForm
          data={data}
          onSave={(input, id) => accounting.saveRecurringTemplate(input, id)}
          onClose={() => setFormOpen(false)}
        />
      ) : null}
      {templates.length === 0 ? (
        <div className="border-base-300 text-base-content/55 mt-3 rounded-xl border border-dashed px-4 py-6 text-center text-sm">
          No recurring templates yet. Monthly rent, insurance and service
          payments are good candidates.
        </div>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="table-sm table whitespace-nowrap">
            <thead>
              <tr>
                <th>Template</th>
                <th>Type</th>
                <th className="text-right">Amount</th>
                <th>Posting</th>
                <th>Next due</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {templates.map((template) => {
                const isDue = template.nextDate <= today;
                return (
                  <tr key={template.id}>
                    <td>
                      <span className="font-bold">{template.label}</span>
                      {template.description ? (
                        <span className="text-base-content/50 ml-2 text-xs">
                          {template.description}
                        </span>
                      ) : null}
                    </td>
                    <td>
                      <span className="badge badge-ghost badge-sm">
                        {TYPE_LABELS[template.type]}
                      </span>
                    </td>
                    <td className="text-right font-mono">
                      {formatVnd(template.amount)}
                    </td>
                    <td className="font-mono text-xs">
                      {template.debitAccount} → {template.creditAccount}
                    </td>
                    <td>
                      <span
                        className={`font-mono ${isDue ? 'text-warning font-bold' : ''}`}>
                        {template.nextDate}
                      </span>
                    </td>
                    <td className="text-right">
                      <button
                        type="button"
                        className="btn btn-ghost btn-xs"
                        aria-label={`Remove template ${template.label}`}
                        onClick={() =>
                          accounting.removeRecurringTemplate(template.id)
                        }>
                        <PiTrash />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
