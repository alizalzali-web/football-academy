import { useState, type FormEvent } from 'react';
import { BadgeDollarSign, Clock3, Download, Plus, Printer, ReceiptText } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useWorkspace } from '@/app/workspace';
import {
  Badge,
  Card,
  DataTable,
  Empty,
  FormActions,
  FormField,
  PageTitle,
  SearchField,
} from '@/components/common';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/dialog';
import { addDays, balance, dateKey, formatDay, invoiceStatus, money } from '@/data/selectors';
import type { Invoice, Payment } from '@/data/types';
import { saveCsv } from '@/lib/utils';
import { EntityForm, Plans } from './directories';

function BillingForm({ mode, close }: { mode: 'invoice' | 'membership'; close: () => void }) {
  const { work, run, pending } = useWorkspace();
  const [planId, setPlanId] = useState('');
  const plan = work.plans.find((item) => item.id === planId);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const playerId = String(form.get('player'));
    if (!plan) return;
    const done =
      mode === 'invoice'
        ? await run(
            {
              type: 'invoice.add',
              value: {
                planId,
                playerId,
                due: String(form.get('due')),
                subtotal: plan.fee,
                discount: Math.round(Number(form.get('discount')) * 100),
              },
            },
            'Invoice issued',
          )
        : await run(
            {
              type: 'membership.add',
              value: {
                planId,
                playerId,
                starts: String(form.get('starts')),
                ends: String(form.get('ends') || '') || undefined,
              },
            },
            'Membership assigned',
          );
    if (done) close();
  }
  return (
    <Modal title={mode === 'invoice' ? 'Issue invoice' : 'Assign membership'} onClose={close}>
      <form className="form-grid" onSubmit={submit}>
        <FormField label="Player" full>
          <select name="player" required>
            <option value="">Select player</option>
            {work.players
              .filter((player) => player.active)
              .map((player) => (
                <option key={player.id} value={player.id}>
                  {player.name}
                </option>
              ))}
          </select>
        </FormField>
        <FormField label="Membership plan" full>
          <select value={planId} onChange={(e) => setPlanId(e.target.value)} required>
            <option value="">Select plan</option>
            {work.plans
              .filter((item) => item.active)
              .map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} · {money(item.fee, work.settings.currency)}
                </option>
              ))}
          </select>
        </FormField>
        {mode === 'invoice' ? (
          <>
            <FormField label="Due date">
              <input name="due" type="date" defaultValue={dateKey(addDays(new Date(), 14))} required />
            </FormField>
            <FormField label={`Discount (${work.settings.currency})`}>
              <input
                name="discount"
                type="number"
                min="0"
                step="0.01"
                max={(plan?.fee ?? 0) / 100}
                defaultValue={0}
                required
              />
            </FormField>
          </>
        ) : (
          <>
            <FormField label="Starts on">
              <input name="starts" type="date" defaultValue={dateKey()} required />
            </FormField>
            <FormField label="Ends on">
              <input name="ends" type="date" />
            </FormField>
          </>
        )}
        <FormActions
          cancel={close}
          pending={pending}
          save={mode === 'invoice' ? 'Issue invoice' : 'Assign membership'}
        />
      </form>
    </Modal>
  );
}

function InvoiceView({
  invoice,
  close,
  canWrite,
}: {
  invoice: Invoice;
  close: () => void;
  canWrite: boolean;
}) {
  const { work, run, pending } = useWorkspace();
  const [stage, setStage] = useState<'invoice' | 'payment' | 'receipt' | 'reverse'>('invoice');
  const [current, setCurrent] = useState<Payment>();
  const [requestId, setRequestId] = useState('');
  const receipts = work.payments.filter((payment) => payment.invoiceId === invoice.id);
  const due = balance(invoice, receipts);
  const currency = work.settings.currency;
  const player = work.players.find((item) => item.id === invoice.playerId);
  const plan = work.plans.find((item) => item.id === invoice.planId);
  const back = () => setStage('invoice');
  return (
    <Modal
      title={
        stage === 'receipt'
          ? 'Payment receipt'
          : stage === 'payment'
            ? 'Record payment'
            : stage === 'reverse'
              ? 'Reverse payment'
              : invoice.number
      }
      description={stage === 'payment' ? `Outstanding balance ${money(due, currency)}` : undefined}
      onClose={close}
      wide={stage === 'invoice'}
    >
      {stage === 'invoice' && (
        <>
          <div className="print-document">
            <div className="invoice-title">
              <div>
                <p>{work.settings.name}</p>
                <h3>{invoice.number}</h3>
                <p>
                  {player?.name ?? 'Player'} · {plan?.name ?? 'Membership'}
                </p>
              </div>
              <Badge value={invoiceStatus(invoice, receipts)} />
            </div>
            <dl className="detail-list">
              <div>
                <dt>Issued</dt>
                <dd>{formatDay(invoice.issued)}</dd>
              </div>
              <div>
                <dt>Due date</dt>
                <dd>{formatDay(invoice.due)}</dd>
              </div>
              <div>
                <dt>Subtotal</dt>
                <dd>{money(invoice.subtotal, currency)}</dd>
              </div>
              <div>
                <dt>Discount</dt>
                <dd>{money(invoice.discount, currency)}</dd>
              </div>
              <div>
                <dt>Outstanding balance</dt>
                <dd>
                  <strong>{money(due, currency)}</strong>
                </dd>
              </div>
            </dl>
          </div>
          <h3 className="section-heading">Payment history</h3>
          {receipts.length ? (
            receipts.map((payment) => (
              <div className="dashboard-list-row" key={payment.id}>
                <span className="icon-tile tone-mint">
                  <ReceiptText size={17} />
                </span>
                <span>
                  <strong>
                    {money(payment.amount, currency)} · {payment.method}
                  </strong>
                  <small>
                    {formatDay(payment.date)}
                    {payment.reversed ? ' · Reversed' : ''}
                  </small>
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setCurrent(payment);
                    setStage('receipt');
                  }}
                >
                  Receipt
                </Button>
                {canWrite && !payment.reversed && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setCurrent(payment);
                      setStage('reverse');
                    }}
                  >
                    Reverse
                  </Button>
                )}
              </div>
            ))
          ) : (
            <Empty title="No payments recorded" />
          )}
          <div className="form-actions">
            <Button variant="outline" onClick={() => window.print()}>
              <Printer size={17} /> Print invoice
            </Button>
            {canWrite && due > 0 && (
              <Button
                onClick={() => {
                  setRequestId(crypto.randomUUID());
                  setStage('payment');
                }}
              >
                <Plus size={17} /> Record payment
              </Button>
            )}
          </div>
        </>
      )}
      {stage === 'payment' && (
        <form
          className="form-grid"
          onSubmit={async (event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            if (
              await run(
                {
                  type: 'payment.add',
                  id: invoice.id,
                  requestId,
                  value: {
                    amount: Math.round(Number(form.get('amount')) * 100),
                    method: form.get('method') as Payment['method'],
                  },
                },
                'Payment recorded',
              )
            )
              back();
          }}
        >
          <FormField label={`Amount (${currency})`}>
            <input name="amount" type="number" min="0.01" step="0.01" max={due / 100} required />
          </FormField>
          <FormField label="Payment method">
            <select name="method">
              <option>Cash</option>
              <option>Bank transfer</option>
            </select>
          </FormField>
          <p className="muted field-full">Record a payment already received by the academy.</p>
          <FormActions cancel={back} pending={pending} save="Record payment" />
        </form>
      )}
      {stage === 'receipt' && current && (
        <>
          <div className="print-document">
            <div className="invoice-title">
              <div>
                <p>{work.settings.name}</p>
                <h3>RCT-{current.id.slice(-8).toUpperCase()}</h3>
                <p>
                  {invoice.number} · {player?.name}
                </p>
              </div>
              <Badge value={current.reversed ? 'Reversed' : 'Paid'} />
            </div>
            <dl className="detail-list">
              <div>
                <dt>Received</dt>
                <dd>{formatDay(current.date)}</dd>
              </div>
              <div>
                <dt>Method</dt>
                <dd>{current.method}</dd>
              </div>
              <div>
                <dt>Amount</dt>
                <dd>{money(current.amount, currency)}</dd>
              </div>
              {current.reversalReason && (
                <div>
                  <dt>Reversal reason</dt>
                  <dd>{current.reversalReason}</dd>
                </div>
              )}
            </dl>
          </div>
          <div className="form-actions">
            <Button variant="outline" onClick={back}>
              Back to invoice
            </Button>
            <Button onClick={() => window.print()}>
              <Printer size={17} /> Print receipt
            </Button>
          </div>
        </>
      )}
      {stage === 'reverse' && current && (
        <form
          className="form-grid"
          onSubmit={async (event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            if (
              await run(
                { type: 'payment.reverse', id: current.id, reason: String(data.get('reason') ?? '').trim() },
                'Payment reversed',
              )
            )
              back();
          }}
        >
          <p className="muted field-full">
            Reverse {money(current.amount, currency)} and restore it to the balance.
          </p>
          <FormField label="Reversal reason" full>
            <textarea name="reason" rows={3} required />
          </FormField>
          <FormActions cancel={back} pending={pending} save="Reverse payment" />
        </form>
      )}
    </Modal>
  );
}

export function Finance() {
  const { work, user } = useWorkspace();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState<'invoice' | 'membership' | 'plan' | null>(null);
  const canWrite = user.role === 'administrator' || user.role === 'finance';
  const currency = work.settings.currency;
  const tab = params.get('tab') ?? 'invoices';
  const status = params.get('status') ?? '';
  const current = work.invoices.find((invoice) => invoice.id === params.get('invoice'));
  const owed = work.invoices.reduce((total, invoice) => total + balance(invoice, work.payments), 0);
  const overdue = work.invoices.filter((invoice) => invoiceStatus(invoice, work.payments) === 'Overdue');
  const rows = work.invoices.filter(
    (invoice) =>
      (!status || invoiceStatus(invoice, work.payments) === status) &&
      `${invoice.number} ${work.players.find((player) => player.id === invoice.playerId)?.name ?? ''}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next);
  };
  return (
    <>
      <PageTitle
        title={canWrite ? 'Finance' : 'Membership fees'}
        subtitle={
          canWrite
            ? 'Manage plans, invoices, payments, and outstanding balances.'
            : 'View invoices, balances, and receipts for your linked players.'
        }
        actions={
          canWrite && (
            <Button
              onClick={() =>
                setModal(tab === 'plans' ? 'plan' : tab === 'memberships' ? 'membership' : 'invoice')
              }
            >
              <Plus size={18} />
              {tab === 'plans'
                ? 'Create plan'
                : tab === 'memberships'
                  ? 'Assign membership'
                  : 'Issue invoice'}
            </Button>
          )
        }
      />
      <div className="small-metrics">
        <Card>
          <BadgeDollarSign size={21} />
          <span>
            Outstanding balance<strong>{money(owed, currency)}</strong>
          </span>
        </Card>
        <Card>
          <Clock3 size={21} />
          <span>
            Overdue invoices<strong>{overdue.length}</strong>
          </span>
        </Card>
        <Card>
          <ReceiptText size={21} />
          <span>
            Paid invoices
            <strong>
              {work.invoices.filter((invoice) => invoiceStatus(invoice, work.payments) === 'Paid').length}
            </strong>
          </span>
        </Card>
      </div>
      {canWrite && (
        <div className="segmented">
          {['invoices', 'plans', 'memberships'].map((item) => (
            <button type="button" key={item} aria-pressed={tab === item} onClick={() => set('tab', item)}>
              {item[0].toUpperCase() + item.slice(1)}
            </button>
          ))}
        </div>
      )}
      {tab === 'plans' && canWrite ? (
        <Plans add={() => setModal('membership')} />
      ) : tab === 'memberships' && canWrite ? (
        <Card title="Player memberships">
          <DataTable
            rows={work.memberships}
            keyOf={(membership) => membership.id}
            page={page}
            changePage={setPage}
            columns={[
              {
                label: 'Player',
                cell: (membership) =>
                  work.players.find((player) => player.id === membership.playerId)?.name ?? '—',
              },
              {
                label: 'Plan',
                cell: (membership) => work.plans.find((plan) => plan.id === membership.planId)?.name ?? '—',
              },
              { label: 'Start', cell: (membership) => formatDay(membership.starts) },
              { label: 'End', cell: (membership) => (membership.ends ? formatDay(membership.ends) : '—') },
              {
                label: 'Status',
                cell: (membership) => (
                  <Badge
                    value={
                      membership.starts > dateKey()
                        ? 'Scheduled'
                        : membership.ends && membership.ends <= dateKey()
                          ? 'Ended'
                          : 'Active'
                    }
                  />
                ),
              },
            ]}
          />
        </Card>
      ) : (
        <Card className="list-card">
          <div className="table-toolbar">
            <SearchField
              placeholder="Search invoices"
              value={search}
              onChange={(value) => {
                setSearch(value);
                setPage(1);
              }}
            />
            <select
              aria-label="Invoice status"
              value={status}
              onChange={(e) => {
                set('status', e.target.value);
                setPage(1);
              }}
            >
              <option value="">All statuses</option>
              {['Open', 'Partial', 'Paid', 'Overdue', 'Voided'].map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
            {canWrite && (
              <Button
                variant="outline"
                onClick={() =>
                  saveCsv('pitchpro-invoices.csv', [
                    ['Invoice', 'Player', 'Due date', 'Status', `Balance ${currency}`],
                    ...rows.map((invoice) => [
                      invoice.number,
                      work.players.find((player) => player.id === invoice.playerId)?.name ?? '',
                      invoice.due,
                      invoiceStatus(invoice, work.payments),
                      balance(invoice, work.payments) / 100,
                    ]),
                  ])
                }
              >
                <Download size={16} /> Export
              </Button>
            )}
          </div>
          <DataTable
            rows={rows}
            keyOf={(invoice) => invoice.id}
            page={page}
            changePage={setPage}
            columns={[
              {
                label: 'Invoice',
                cell: (invoice) => (
                  <button type="button" className="table-link" onClick={() => set('invoice', invoice.id)}>
                    {invoice.number}
                  </button>
                ),
              },
              {
                label: 'Player',
                cell: (invoice) => work.players.find((player) => player.id === invoice.playerId)?.name ?? '—',
              },
              { label: 'Due', cell: (invoice) => formatDay(invoice.due) },
              {
                label: 'Invoice total',
                cell: (invoice) => money(invoice.subtotal - invoice.discount, currency),
              },
              { label: 'Balance', cell: (invoice) => money(balance(invoice, work.payments), currency) },
              { label: 'Status', cell: (invoice) => <Badge value={invoiceStatus(invoice, work.payments)} /> },
            ]}
          />
        </Card>
      )}
      {modal === 'plan' && <EntityForm edit={{ kind: 'plan' }} close={() => setModal(null)} />}
      {(modal === 'invoice' || modal === 'membership') && (
        <BillingForm mode={modal} close={() => setModal(null)} />
      )}
      {current && (
        <InvoiceView
          key={current.id}
          invoice={current}
          close={() => set('invoice', '')}
          canWrite={canWrite}
        />
      )}
    </>
  );
}
