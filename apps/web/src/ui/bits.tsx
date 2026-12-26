import { useEffect, useRef, type ReactElement, type ReactNode } from 'react';

/** Bảng trượt từ dưới lên, dùng cho xác nhận, biên bản và kết quả. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }): ReactElement {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const esc = (e: globalThis.KeyboardEvent): void => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', esc);
    return () => {
      window.removeEventListener('keydown', esc);
      before?.focus?.();
    };
    // Chỉ chạy khi mở và đóng
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="sheet-back" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} ref={ref} tabIndex={-1}>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}

export function TopBar({ title, onBack, children }: { title: string; onBack: () => void; children?: ReactNode }): ReactElement {
  return (
    <header className="topbar">
      <button type="button" className="icon-btn" onClick={onBack} aria-label="Quay lại">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
      </button>
      <h1>{title}</h1>
      <div className="topbar-end">{children}</div>
    </header>
  );
}

export interface Choice<T> {
  value: T;
  label: string;
  note?: string;
}
export function Options<T extends string | number>({ name, value, list, onChange, wide = false }: {
  name: string; value: T; list: Choice<T>[]; onChange: (v: T) => void; wide?: boolean;
}): ReactElement {
  return (
    <div className={wide ? 'options wide' : list.length === 4 ? 'options four' : 'options'} role="radiogroup" aria-label={name}>
      {list.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={o.value === value} className="option" onClick={() => onChange(o.value)}>
          <span>{o.label}</span>
          {o.note && <small>{o.note}</small>}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ label, note, on, onChange }: { label: string; note?: string; on: boolean; onChange: (v: boolean) => void }): ReactElement {
  return (
    <button type="button" role="switch" aria-checked={on} className="toggle" onClick={() => onChange(!on)}>
      <span>
        {label}
        {note && <small>{note}</small>}
      </span>
      <i aria-hidden="true" />
    </button>
  );
}
