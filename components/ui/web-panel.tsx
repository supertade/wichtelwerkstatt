import { cn } from '@/lib/utils';
import { ChevronDown, type LucideIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * Building blocks of the wide account and settings pages (design/wichtelpost-web WebKonto, WebEinstellungen): a title
 * with a handwritten note, cream panels with an icon header, rows with an action on the right, and a section nav.
 */

export const WebPageTitle = ({ title, note }: { title: string; note?: string }) => (
  <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1.5">
    <h1 className="text-6xl leading-none">
      {title}
    </h1>
    {note && <span className="inline-block -rotate-2 font-hand text-[32px] leading-[normal] font-bold text-primary">{note}</span>}
  </div>
);

/** The 52px tile left of a panel's heading: a colour, a tilt and a 26px icon. */
export const WebIconTile = ({ icon: Icon, className }: { icon: LucideIcon; className: string }) => (
  <span aria-hidden="true" className={cn('grid size-[52px] flex-none place-items-center rounded-xl border-(length:--border-width) border-outline', className)}>
    <Icon className="size-[26px]" strokeWidth={2.2} />
  </span>
);

const panel = 'scroll-mt-6 overflow-hidden rounded-[18px] border-(length:--border-width) border-outline bg-surface shadow-[6px_6px_0_var(--color-outline)]';

type WebPanelProps = {
  id?: string;
  title: string;
  subtitle?: ReactNode;
  icon?: ReactNode;
  footer?: ReactNode;
  className?: string;
  children: ReactNode;
};

/** A panel with a heading row over a dashed line; `footer`: a sand-coloured bar for the save button. */
export const WebPanel = ({ id, title, subtitle, icon, footer, className, children }: WebPanelProps) => (
  <section id={id} aria-labelledby={id && `${id}-title`} className={cn(panel, className)}>
    <div className="flex items-center gap-4 border-b-(length:--border-width) border-dashed border-tan px-7 py-[22px]">
      {icon}
      <div className="flex flex-col">
        <h2 id={id && `${id}-title`} className="text-[30px] leading-[1.1]">
          {title}
        </h2>
        {subtitle && <span className="text-[15px] font-bold text-muted">{subtitle}</span>}
      </div>
    </div>
    {children}
    {footer && <WebPanelFooter>{footer}</WebPanelFooter>}
  </section>
);

export const WebPanelFooter = ({ className, children }: { className?: string; children: ReactNode }) => (
  <div className={cn('flex flex-wrap items-center justify-end gap-x-5 gap-y-3 border-t-(length:--border-width) border-dashed border-tan bg-[#f6e8cf] px-7 py-4', className)}>
    {children}
  </div>
);

type WebDisclosureProps = Omit<WebPanelProps, 'footer'> & { defaultOpen?: boolean; danger?: boolean };

/** A panel that opens and closes on its heading row; opens by itself when the URL hash names its `id`. */
export const WebDisclosure = ({ id, title, subtitle, icon, defaultOpen = false, danger = false, className, children }: WebDisclosureProps) => {
  const details = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (!id) return;
    const openIfTargeted = () => {
      if (location.hash === `#${id}` && details.current) details.current.open = true;
    };
    openIfTargeted();
    window.addEventListener('hashchange', openIfTargeted);
    return () => window.removeEventListener('hashchange', openIfTargeted);
  }, [id]);

  return (
    <details ref={details} id={id} open={defaultOpen || undefined} className={cn(panel, 'group/web-disclosure', danger && 'danger-stripes', className)}>
      <summary className="flex cursor-pointer list-none items-center gap-4 px-7 py-[22px] [&::-webkit-details-marker]:hidden">
        {icon}
        <span className="flex flex-1 flex-col">
          <span className="font-heading text-[30px] leading-[1.1]">{title}</span>
          {subtitle && <span className={cn('text-[15px]', danger ? 'font-extrabold text-[#7a1222]' : 'font-bold text-muted')}>{subtitle}</span>}
        </span>
        <ChevronDown aria-hidden="true" className="size-6 shrink-0 transition-transform group-open/web-disclosure:rotate-180" strokeWidth={2.4} />
      </summary>
      {children}
    </details>
  );
};

/** A form label in the wide designs: 17px black, with "optional" in hand lettering beside it. */
export const WebLabel = ({ htmlFor, as = 'span', optional = false, className, children }: { htmlFor?: string; as?: 'span' | 'legend'; optional?: boolean; className?: string; children: ReactNode }) => {
  const t = useTranslations('ui.field');
  const Tag = htmlFor ? 'label' : as;
  return (
    <Tag htmlFor={htmlFor} className={cn('flex items-baseline gap-2.5 text-[17px] font-black', className)}>
      {children}
      {optional && <span className="font-hand text-[21px] font-bold text-muted">{t('optional')}</span>}
    </Tag>
  );
};

/** The 54px inputs of the wide forms. */
export const webInput = 'h-[54px] rounded-xl border-(length:--border-width) border-outline px-4 text-[17px]';

/** A plain panel without a heading row, for a single setting. */
export const WebCard = ({ id, className, children }: { id?: string; className?: string; children: ReactNode }) => (
  <section id={id} className={cn(panel, 'px-7', className)}>
    {children}
  </section>
);

/** A row: title and description on the left, `action` on the right; wraps under it when narrow. */
export const WebRow = ({ title, description, action, className }: { title: ReactNode; description?: ReactNode; action?: ReactNode; className?: string }) => (
  <div className={cn('flex flex-wrap items-center gap-x-6 gap-y-3.5 py-5', className)}>
    <div className="flex flex-[1_1_320px] flex-col gap-1">
      <h3 className="font-sans text-[18px] font-black">{title}</h3>
      {description && <p className="text-[15px] leading-normal font-bold text-muted">{description}</p>}
    </div>
    {action}
  </div>
);

export type SectionNavItem = { id: string; label: string; count?: number; danger?: boolean };

/** Marks the section nearest the top of the viewport; the first until the page scrolls. */
const useCurrentSection = (ids: string[]) => {
  const [current, setCurrent] = useState(ids[0]);
  const key = ids.join(' ');
  useEffect(() => {
    const sections = key.split(' ').flatMap((id) => document.getElementById(id) ?? []);
    const update = () => {
      const passed = sections.filter((section) => section.getBoundingClientRect().top <= 140);
      setCurrent((passed.at(-1) ?? sections[0])?.id);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, [key]);
  return current;
};

/** The side nav: links to the page's sections, the current one green; the last one red when it's the danger zone. */
export const SectionNav = ({ label, items }: { label: string; items: SectionNavItem[] }) => {
  const current = useCurrentSection(items.map((item) => item.id));
  return (
    <nav aria-label={label} className="flex flex-col overflow-hidden rounded-2xl border-(length:--border-width) border-outline bg-surface shadow-[5px_5px_0_var(--color-outline)]">
      {items.map((item, index) => {
        const active = item.id === current;
        const last = index === items.length - 1;
        return (
          <a
            key={item.id}
            href={`#${item.id}`}
            aria-current={active ? 'true' : undefined}
            className={cn(
              'flex items-center gap-3 px-[18px] py-3.5 text-[16px] no-underline',
              active ? 'border-b-(length:--border-width) border-outline bg-green font-black text-white hover:text-white' : 'font-extrabold text-ink',
              !active && !last && 'border-b-2 border-dashed border-tan',
              active && last && 'border-b-0',
              item.danger && !active && 'font-black text-red-dark'
            )}
          >
            <span
              aria-hidden="true"
              className={cn('size-3 rounded-full border-2', item.danger && !active ? 'border-red-dark' : 'border-outline', active && 'bg-gold')}
            />
            {item.label}
            {Boolean(item.count) && (
              <span className="ml-auto inline-flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-outline bg-gold px-1.5 text-xs font-black text-ink">
                {item.count}
              </span>
            )}
          </a>
        );
      })}
    </nav>
  );
};

/** Main column and side column, as wide as the app pages. */
export const WebSettingsLayout = ({ main, aside }: { main: ReactNode; aside: ReactNode }) => (
  <div className="flex flex-wrap items-start gap-9 leading-[normal]">
    <div className="flex min-w-0 flex-[999_1_600px] flex-col gap-9">{main}</div>
    <aside className="sticky top-6 flex flex-[1_1_260px] flex-col gap-[22px]">{aside}</aside>
  </div>
);
