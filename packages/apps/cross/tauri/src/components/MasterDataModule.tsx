'use client';

import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import {
  PiFileText,
  PiPackage,
  PiPencilSimple,
  PiPlus,
  PiStorefront,
  PiUsers,
  PiX,
} from 'react-icons/pi';

import { formatVnd, partyStatement } from '@/lib/accounting';
import type { AccountingState } from '@/lib/useAccounting';
import { DOCUMENT_TYPE_LABELS } from '@/lib/types';
import type { Item, Party, Warehouse, WorkspaceData } from '@/lib/types';

type EditorState =
  | { kind: 'party'; party?: Party }
  | { kind: 'item'; item?: Item }
  | { kind: 'warehouse'; warehouse?: Warehouse }
  | null;

function Card({ children }: { children: React.ReactNode }) {
  return (
    <div className="card bg-base-100 border-base-300 border shadow-sm">
      <div className="card-body gap-3 p-5">{children}</div>
    </div>
  );
}

function EditorModal({
  editor,
  accounting,
  onClose,
}: {
  editor: NonNullable<EditorState>;
  accounting: AccountingState;
  onClose: () => void;
}) {
  const party = editor.kind === 'party' ? editor.party : undefined;
  const item = editor.kind === 'item' ? editor.item : undefined;
  const warehouse = editor.kind === 'warehouse' ? editor.warehouse : undefined;

  const [error, setError] = useState<string | null>(null);
  const title = {
    party: party ? 'Edit party' : 'New party',
    item: item ? 'Edit item' : 'New item',
    warehouse: warehouse ? 'Edit warehouse' : 'New warehouse',
  }[editor.kind];

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (key: string) => String(form.get(key) ?? '');
    const integer = (key: string) => Number.parseInt(text(key), 10);
    try {
      if (editor.kind === 'party') {
        accounting.saveParty(
          {
            role: text('role') as Party['role'],
            name: text('name'),
            taxCode: text('taxCode'),
            riskLevel: text('riskLevel') as Party['riskLevel'],
          },
          party?.id
        );
      } else if (editor.kind === 'item') {
        accounting.saveItem(
          {
            sku: text('sku'),
            name: text('name'),
            unit: text('unit'),
            reorderPoint: integer('reorderPoint'),
            unitCost: integer('unitCost'),
          },
          item?.sku
        );
      } else {
        accounting.saveWarehouse(
          { code: text('code'), name: text('name') },
          warehouse?.id
        );
      }
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save.');
    }
  };

  return (
    <div className="modal modal-open">
      <div className="modal-box max-w-lg">
        <div className="flex items-start justify-between">
          <h3 className="text-lg font-black">{title}</h3>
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
          {editor.kind === 'party' ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <label className="form-control">
                  <span className="label-text mb-1 text-xs font-bold">
                    Role
                  </span>
                  <select
                    name="role"
                    className="select select-bordered select-sm"
                    defaultValue={party?.role ?? 'customer'}>
                    <option value="customer">Customer</option>
                    <option value="supplier">Supplier</option>
                  </select>
                </label>
                <label className="form-control">
                  <span className="label-text mb-1 text-xs font-bold">
                    Risk level
                  </span>
                  <select
                    name="riskLevel"
                    className="select select-bordered select-sm"
                    defaultValue={party?.riskLevel ?? 'low'}>
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </label>
              </div>
              <label className="form-control block">
                <span className="label-text mb-1 text-xs font-bold">Name</span>
                <input
                  name="name"
                  className="input input-bordered input-sm w-full"
                  defaultValue={party?.name ?? ''}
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
                  defaultValue={party?.taxCode ?? ''}
                  required
                />
              </label>
            </>
          ) : null}
          {editor.kind === 'item' ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <label className="form-control">
                  <span className="label-text mb-1 text-xs font-bold">SKU</span>
                  <input
                    name="sku"
                    className="input input-bordered input-sm w-full font-mono"
                    defaultValue={item?.sku ?? ''}
                    readOnly={Boolean(item)}
                    required
                  />
                </label>
                <label className="form-control">
                  <span className="label-text mb-1 text-xs font-bold">
                    Unit
                  </span>
                  <input
                    name="unit"
                    className="input input-bordered input-sm w-full"
                    defaultValue={item?.unit ?? ''}
                    placeholder="kg, bag, box…"
                    required
                  />
                </label>
              </div>
              <label className="form-control block">
                <span className="label-text mb-1 text-xs font-bold">Name</span>
                <input
                  name="name"
                  className="input input-bordered input-sm w-full"
                  defaultValue={item?.name ?? ''}
                  required
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="form-control">
                  <span className="label-text mb-1 text-xs font-bold">
                    Reorder point
                  </span>
                  <input
                    name="reorderPoint"
                    type="number"
                    min={0}
                    step={1}
                    className="input input-bordered input-sm w-full"
                    defaultValue={item?.reorderPoint ?? 0}
                    required
                  />
                </label>
                <label className="form-control">
                  <span className="label-text mb-1 text-xs font-bold">
                    Initial unit cost (integer đồng)
                  </span>
                  <input
                    name="unitCost"
                    type="number"
                    min={0}
                    step={1}
                    className="input input-bordered input-sm w-full"
                    defaultValue={item?.unitCost ?? 0}
                    readOnly={Boolean(item)}
                    required
                  />
                </label>
              </div>
              {item ? (
                <p className="text-base-content/50 text-xs">
                  SKU and unit cost are fixed after creation; valuation changes
                  flow through purchase and adjustment documents.
                </p>
              ) : null}
            </>
          ) : null}
          {editor.kind === 'warehouse' ? (
            <>
              <label className="form-control block">
                <span className="label-text mb-1 text-xs font-bold">Code</span>
                <input
                  name="code"
                  className="input input-bordered input-sm w-full font-mono"
                  defaultValue={warehouse?.code ?? ''}
                  required
                />
              </label>
              <label className="form-control block">
                <span className="label-text mb-1 text-xs font-bold">Name</span>
                <input
                  name="name"
                  className="input input-bordered input-sm w-full"
                  defaultValue={warehouse?.name ?? ''}
                  required
                />
              </label>
            </>
          ) : null}
          <div className="modal-action">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-neutral btn-sm">
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function PartyStatementCard({
  data,
  partyId,
  onClose,
  onViewDocument,
}: {
  data: WorkspaceData;
  partyId: string;
  onClose: () => void;
  onViewDocument?: (documentId: string) => void;
}) {
  const [periodInput, setPeriodInput] = useState('');
  const period = useMemo(() => {
    if (!/^\d{4}-\d{2}$/.test(periodInput)) return undefined;
    const [year, month] = periodInput.split('-').map(Number);
    const end = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
    return { start: `${periodInput}-01`, end };
  }, [periodInput]);
  const statement = partyStatement(data, partyId, period);
  if (!statement) return null;
  const direction =
    statement.party.role === 'customer' ? 'receivable' : 'payable';
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-black">
            <PiFileText /> {statement.party.name} — account statement
          </h2>
          <p className="text-base-content/50 mt-1 text-sm">
            Approved postings to {statement.controlAccountCode}{' '}
            {direction === 'receivable'
              ? 'trade receivables'
              : 'trade payables'}{' '}
            in chronological order; positive balances are{' '}
            {direction === 'receivable'
              ? 'amounts the customer owes'
              : 'amounts owed to the supplier'}
            .
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="month"
            className="input input-sm input-bordered"
            value={periodInput}
            onChange={(event) => setPeriodInput(event.target.value)}
            aria-label="Statement period"
          />
          {periodInput ? (
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              onClick={() => setPeriodInput('')}>
              All time
            </button>
          ) : null}
          <span className="badge badge-outline font-mono">
            closing {formatVnd(statement.closingBalance)}
          </span>
          <button
            type="button"
            className="btn btn-ghost btn-xs"
            onClick={onClose}>
            Close
          </button>
        </div>
      </div>
      {statement.rows.length === 0 &&
      !(
        period &&
        statement.openingBalance !== undefined &&
        statement.openingBalance !== 0
      ) ? (
        <div className="border-base-300 text-base-content/55 rounded-xl border border-dashed px-4 py-6 text-center text-sm">
          No approved control-account postings for this party
          {period ? ' in this period' : ''} yet.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="table-sm table whitespace-nowrap">
            <thead>
              <tr>
                <th>Date</th>
                <th>Document</th>
                <th>Description</th>
                <th className="text-right">Debit</th>
                <th className="text-right">Credit</th>
                <th className="text-right">Balance</th>
              </tr>
            </thead>
            <tbody>
              {period && statement.openingBalance !== undefined ? (
                <tr className="text-base-content/60">
                  <td className="font-mono">{period.start}</td>
                  <td colSpan={2} className="font-semibold">
                    Opening balance carried forward
                  </td>
                  <td className="text-right font-mono">—</td>
                  <td className="text-right font-mono">—</td>
                  <td className="text-right font-mono font-bold">
                    {formatVnd(statement.openingBalance)}
                  </td>
                </tr>
              ) : null}
              {statement.rows.map((row) => (
                <tr
                  key={row.documentId}
                  className={
                    onViewDocument ? 'hover cursor-pointer' : undefined
                  }
                  onClick={() => onViewDocument?.(row.documentId)}>
                  <td className="font-mono">{row.date}</td>
                  <td>
                    <span className="font-mono font-bold">
                      {row.documentNumber}
                    </span>{' '}
                    <span className="badge badge-ghost badge-xs">
                      {DOCUMENT_TYPE_LABELS[row.documentType]}
                    </span>
                  </td>
                  <td className="max-w-md truncate">{row.description}</td>
                  <td className="text-right font-mono">
                    {row.debit > 0 ? formatVnd(row.debit) : '—'}
                  </td>
                  <td className="text-right font-mono">
                    {row.credit > 0 ? formatVnd(row.credit) : '—'}
                  </td>
                  <td className="text-right font-mono font-bold">
                    {formatVnd(row.balance)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

export default function MasterDataModule({
  data,
  accounting,
  onViewDocument,
}: {
  data: WorkspaceData;
  accounting: AccountingState;
  onViewDocument?: (documentId: string) => void;
}) {
  const [editor, setEditor] = useState<EditorState>(null);
  const [statementPartyId, setStatementPartyId] = useState<string | null>(null);
  const [partyFilter, setPartyFilter] = useState<
    'all' | 'customer' | 'supplier'
  >('all');

  const parties = useMemo(
    () =>
      data.parties.filter(
        (party) => partyFilter === 'all' || party.role === partyFilter
      ),
    [data.parties, partyFilter]
  );

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="flex items-center gap-2 text-lg font-black">
            <PiUsers /> Parties
          </h2>
          <div className="join ml-auto">
            {(['all', 'customer', 'supplier'] as const).map((filter) => (
              <button
                key={filter}
                type="button"
                className={`join-item btn btn-xs ${
                  partyFilter === filter ? 'btn-neutral' : 'btn-outline'
                }`}
                onClick={() => setPartyFilter(filter)}>
                {filter === 'all'
                  ? 'All'
                  : filter === 'customer'
                    ? 'Customers'
                    : 'Suppliers'}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="btn btn-neutral btn-xs"
            onClick={() => setEditor({ kind: 'party' })}>
            <PiPlus /> New party
          </button>
        </div>
        {parties.length === 0 ? (
          <div className="border-base-300 text-base-content/55 rounded-xl border border-dashed px-4 py-6 text-center text-sm">
            No parties in this filter yet. Create customers and suppliers to use
            them in invoice documents.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-sm table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Role</th>
                  <th>Tax code</th>
                  <th>Risk</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {parties.map((party) => (
                  <tr key={party.id}>
                    <td className="font-semibold">{party.name}</td>
                    <td>
                      <span className="badge badge-outline badge-sm">
                        {party.role}
                      </span>
                    </td>
                    <td className="font-mono text-xs">{party.taxCode}</td>
                    <td>
                      <span
                        className={`badge badge-sm ${
                          party.riskLevel === 'high'
                            ? 'badge-error badge-soft'
                            : party.riskLevel === 'medium'
                              ? 'badge-warning badge-soft'
                              : 'badge-outline'
                        }`}>
                        {party.riskLevel}
                      </span>
                    </td>
                    <td className="text-right whitespace-nowrap">
                      <button
                        type="button"
                        className="btn btn-ghost btn-xs"
                        aria-label={`Statement for ${party.name}`}
                        onClick={() =>
                          setStatementPartyId((current) =>
                            current === party.id ? null : party.id
                          )
                        }>
                        <PiFileText /> Statement
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-xs"
                        aria-label={`Edit ${party.name}`}
                        onClick={() => setEditor({ kind: 'party', party })}>
                        <PiPencilSimple /> Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {statementPartyId ? (
        <PartyStatementCard
          data={data}
          partyId={statementPartyId}
          onClose={() => setStatementPartyId(null)}
          onViewDocument={onViewDocument}
        />
      ) : null}

      <Card>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="flex items-center gap-2 text-lg font-black">
            <PiPackage /> Inventory items
          </h2>
          <button
            type="button"
            className="btn btn-neutral btn-xs ml-auto"
            onClick={() => setEditor({ kind: 'item' })}>
            <PiPlus /> New item
          </button>
        </div>
        {data.items.length === 0 ? (
          <div className="border-base-300 text-base-content/55 rounded-xl border border-dashed px-4 py-6 text-center text-sm">
            No inventory items yet. Items created here become available to
            stock-moving invoice, adjustment and transfer documents.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-sm table">
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Name</th>
                  <th>Unit</th>
                  <th className="text-right">On hand</th>
                  <th className="text-right">Reorder point</th>
                  <th className="text-right">Unit cost</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.items.map((item) => (
                  <tr key={item.sku}>
                    <td className="font-mono text-xs font-bold">{item.sku}</td>
                    <td className="font-semibold">{item.name}</td>
                    <td>{item.unit}</td>
                    <td className="text-right font-mono">{item.onHand}</td>
                    <td className="text-right font-mono">
                      {item.reorderPoint}
                    </td>
                    <td className="text-right font-mono">
                      {formatVnd(item.unitCost)}
                    </td>
                    <td className="text-right">
                      <button
                        type="button"
                        className="btn btn-ghost btn-xs"
                        aria-label={`Edit ${item.sku}`}
                        onClick={() => setEditor({ kind: 'item', item })}>
                        <PiPencilSimple /> Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="flex items-center gap-2 text-lg font-black">
            <PiStorefront /> Warehouses
          </h2>
          <button
            type="button"
            className="btn btn-neutral btn-xs ml-auto"
            onClick={() => setEditor({ kind: 'warehouse' })}>
            <PiPlus /> New warehouse
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="table-sm table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Name</th>
                <th className="text-right">Stocked items</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.warehouses.map((warehouse) => (
                <tr key={warehouse.id}>
                  <td className="font-mono text-xs font-bold">
                    {warehouse.code}
                  </td>
                  <td className="font-semibold">{warehouse.name}</td>
                  <td className="text-right font-mono">
                    {
                      data.warehouseStocks.filter(
                        (stock) =>
                          stock.warehouseId === warehouse.id && stock.onHand > 0
                      ).length
                    }
                  </td>
                  <td className="text-right">
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs"
                      aria-label={`Edit ${warehouse.name}`}
                      onClick={() =>
                        setEditor({ kind: 'warehouse', warehouse })
                      }>
                      <PiPencilSimple /> Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {editor ? (
        <EditorModal
          editor={editor}
          accounting={accounting}
          onClose={() => setEditor(null)}
        />
      ) : null}
    </div>
  );
}
