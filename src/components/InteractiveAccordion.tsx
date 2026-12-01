import React, { useEffect, useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';

export interface AccordionItem {
  id: string;
  title: string;
  content: React.ReactNode;
  image?: string;
  imageAlt?: string;
}

interface Props {
  items: AccordionItem[];
  storageKey: string;
  title?: string;
}

export const InteractiveAccordion: React.FC<Props> = ({ items, storageKey, title }) => {
  const uid = useId();
  const [open, setOpen] = useState<Set<string>>(new Set());

  useEffect(() => {
    try {
      const raw = localStorage.getItem(`dba_acc_${storageKey}`);
      const arr = raw ? JSON.parse(raw) : [];
      if (Array.isArray(arr)) setOpen(new Set(arr.filter((x) => typeof x === 'string')));
    } catch { /* ignore */ }
  }, [storageKey]);

  const toggle = (id: string) => {
    const next = new Set(open);
    if (next.has(id)) next.delete(id); else next.add(id);
    setOpen(next);
    try { localStorage.setItem(`dba_acc_${storageKey}`, JSON.stringify(Array.from(next))); } catch { /* ignore */ }
  };

  return (
    <section className="my-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden" aria-label={title || 'Acordeón'}>
      {title && <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-700 font-semibold text-slate-900 dark:text-slate-100">{title}</div>}
      <div className="divide-y divide-slate-200 dark:divide-slate-700">
        {items.map((item) => {
          const isOpen = open.has(item.id);
          const panelId = `${uid}-${item.id}-panel`;
          const btnId = `${uid}-${item.id}-btn`;
          return (
            <div key={item.id}>
              <h3 className="m-0">
                <button
                  id={btnId}
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => toggle(item.id)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(item.id); } }}
                  className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left text-sm sm:text-base font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800/60 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-blue-500"
                >
                  <span>{item.title}</span>
                  <ChevronDown className={`w-5 h-5 shrink-0 text-slate-500 transition-transform ${isOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
                </button>
              </h3>
              <div
                id={panelId}
                role="region"
                aria-labelledby={btnId}
                hidden={!isOpen}
                className="px-4 pb-4 text-sm text-slate-700 dark:text-slate-200"
              >
                {isOpen && (
                  <div className="space-y-3 pt-1">
                    <div className="prose prose-sm dark:prose-invert max-w-none">{item.content}</div>
                    {item.image && <img src={item.image} alt={item.imageAlt || item.title} className="max-w-full h-auto rounded-lg border border-slate-200 dark:border-slate-700" loading="lazy" />}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
