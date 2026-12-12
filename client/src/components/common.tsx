import { ArrowUpRight, ChevronLeft, ChevronRight, CircleAlert, Inbox, Search } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { initials } from '@/data/selectors';
import { Button } from './ui/button';

export function PageTitle({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="heading-actions">{actions}</div>}
    </div>
  );
}

export function Card({
  title,
  subtitle,
  actions,
  children,
  className = '',
}: {
  title?: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`card ${className}`}>
      {(title || actions) && (
        <header className="card-heading">
          <div>
            {title && <h2>{title}</h2>}
            {subtitle && <p>{subtitle}</p>}
          </div>
          {actions}
        </header>
      )}
      {children}
    </section>
  );
}

export function CardLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="text-link">
      {children}
      <ArrowUpRight size={14} aria-hidden="true" />
    </Link>
  );
}

export function Avatar({
  name,
  photo,
  tone = 'mint',
  small = false,
}: {
  name: string;
  photo?: string;
  tone?: string;
  small?: boolean;
}) {
  return (
    <span className={`avatar tone-${tone} ${small ? 'avatar-small' : ''}`} aria-hidden="true">
      {photo ? <img src={photo} alt="" /> : initials(name)}
    </span>
  );
}

const success = ['Active', 'Present', 'Paid', 'Available', 'Completed', 'Starter'];
const warning = ['Overdue', 'Absent', 'Cancelled', 'Retired'];
const neutral = ['Late', 'Partial', 'Maintenance', 'Injured'];
export function Badge({ value }: { value: string }) {
  const color = success.includes(value)
    ? 'mint'
    : warning.includes(value)
      ? 'rose'
      : neutral.includes(value)
        ? 'amber'
        : 'slate';
  return (
    <span className={`badge tone-${color}`}>
      <span aria-hidden="true" />
      {value}
    </span>
  );
}

export function Empty({ title = 'Nothing here yet', description }: { title?: string; description?: string }) {
  return (
    <div className="empty-state">
      <span className="icon-tile tone-mint">
        <Inbox size={19} />
      </span>
      <h3>{title}</h3>
      {description && <p>{description}</p>}
    </div>
  );
}

export function ErrorState({
  title = 'Something went wrong',
  text,
  retry,
}: {
  title?: string;
  text: string;
  retry?: () => void;
}) {
  return (
    <Card>
      <div className="empty-state" role="alert">
        <span className="icon-tile tone-rose">
          <CircleAlert size={19} />
        </span>
        <h3>{title}</h3>
        <p>{text}</p>
        {retry && <Button onClick={retry}>Try again</Button>}
      </div>
    </Card>
  );
}

export function Loading() {
  return (
    <div aria-label="Loading workspace" className="skeleton-layout" role="status">
      <div />
      <div />
      <div />
      <div />
    </div>
  );
}

export function SearchField({
  onChange,
  ...props
}: Omit<ComponentProps<'input'>, 'onChange'> & { onChange: (value: string) => void }) {
  return (
    <label className="search-field">
      <Search size={17} aria-hidden="true" />
      <input
        type="search"
        aria-label={props.placeholder ?? 'Search records'}
        onChange={(event) => onChange(event.target.value)}
        {...props}
      />
    </label>
  );
}

export function DataTable<T>({
  rows,
  columns,
  keyOf,
  empty,
  page = 1,
  size = 10,
  changePage,
}: {
  rows: T[];
  columns: { label: string; cell: (row: T) => ReactNode }[];
  keyOf: (row: T) => string;
  empty?: string;
  page?: number;
  size?: number;
  changePage?: (page: number) => void;
}) {
  if (!rows.length)
    return <Empty title={empty ?? 'No matching records'} description="Try a different search or filter." />;
  const finalPage = Math.max(1, Math.ceil(rows.length / size));
  const current = Math.min(page, finalPage);
  const start = changePage ? (current - 1) * size : 0;
  const shown = changePage ? rows.slice(start, start + size) : rows;
  return (
    <>
      <div className="table-scroll" tabIndex={0}>
        <table>
          <thead>
            <tr>
              {columns.map(({ label }) => (
                <th key={label} scope="col">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((row) => (
              <tr key={keyOf(row)}>
                {columns.map(({ label, cell }) => (
                  <td key={label}>{cell(row)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {changePage && (
        <div className="pagination">
          <span>
            {start + 1}–{start + shown.length} of {rows.length} records
          </span>
          <div>
            <Button
              size="icon"
              variant="outline"
              disabled={current === 1}
              onClick={() => changePage(current - 1)}
              aria-label="Previous page"
            >
              <ChevronLeft size={17} />
            </Button>
            <span>
              {current} / {finalPage}
            </span>
            <Button
              size="icon"
              variant="outline"
              disabled={current === finalPage}
              onClick={() => changePage(current + 1)}
              aria-label="Next page"
            >
              <ChevronRight size={17} />
            </Button>
          </div>
        </div>
      )}
    </>
  );
}

export function FormField({
  label,
  error,
  children,
  full = false,
}: {
  label: string;
  error?: string;
  children: ReactNode;
  full?: boolean;
}) {
  return (
    <label className={`field ${full ? 'field-full' : ''}`}>
      <span>{label}</span>
      {children}
      {error && <small role="alert">{error}</small>}
    </label>
  );
}

export function FormActions({
  cancel,
  pending,
  save = 'Save changes',
}: {
  cancel: () => void;
  pending?: boolean;
  save?: string;
}) {
  return (
    <div className="form-actions">
      <Button type="button" variant="outline" onClick={cancel}>
        Cancel
      </Button>
      <Button type="submit" disabled={pending}>
        {pending ? 'Saving…' : save}
      </Button>
    </div>
  );
}
