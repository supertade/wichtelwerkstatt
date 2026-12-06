import { Button } from '@/components/ui/button';
import { withTooltip } from '@/components/ui/tooltip';
import { Plus, Trash2, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { GroupMember } from './group-data';
import { MemberSelect } from './member-select';

type KeepApartRowsEditorProps = {
  rows: string[][];
  members: GroupMember[];
  onChange: (rows: string[][]) => void;
};

/** Rows of people who don't draw each other: a couple, a family, two exes. Anyone can be in several rows. */
export const KeepApartRowsEditor = ({ rows, members, onChange }: KeepApartRowsEditorProps) => {
  const t = useTranslations('group.keep-apart.rows');
  const nameOf = (id: string) => members.find((m) => m.id === id)?.name ?? '?';
  const replace = (index: number, ids: string[]) => onChange(rows.map((row, i) => (i === index ? ids : row)));

  return (
    <div className="flex flex-col gap-4">
      {rows.map((row, index) => {
        const others = members.filter((m) => !row.includes(m.id));
        return (
          <div key={index} role="group" aria-label={t('label', { number: index + 1 })} className="flex flex-col gap-3 border-2 border-outline p-3">
            <div className="flex flex-wrap items-center gap-2">
              {row.map((id) => (
                <span key={id} className="inline-flex items-center gap-1 border-2 border-outline bg-primary-muted py-0.5 pl-2">
                  {nameOf(id)}
                  {withTooltip(
                    t('remove-person', { name: nameOf(id) }),
                    <Button variant="ghost" size="icon-sm" onClick={() => replace(index, row.filter((r) => r !== id))}>
                      <X aria-hidden="true" />
                    </Button>
                  )}
                </span>
              ))}
              {others.length > 0 && (
                <MemberSelect
                  id={`keep-apart-${index}-add`}
                  label={t('add-person')}
                  placeholder={t('add-person')}
                  members={others}
                  value=""
                  onChange={(id) => id && replace(index, [...row, id])}
                />
              )}
              <Button variant="ghost" size="sm" className="ml-auto" onClick={() => onChange(rows.filter((_, i) => i !== index))}>
                {t('remove')}
              </Button>
            </div>
            {row.length < 2 && <p className="text-sm text-muted">{t('needs-two')}</p>}
          </div>
        );
      })}
      <Button variant="neutral" size="sm" className="self-start" disabled={members.length < 2} onClick={() => onChange([...rows, []])}>
        <Plus aria-hidden="true" />
        {t('add')}
      </Button>
    </div>
  );
};

/** design/wichtelpost-web WebEinstellungen: each row as a white strip with name chips and a "+ Person" pill. */
export const KeepApartRowsWide = ({ rows, members, onChange }: KeepApartRowsEditorProps) => {
  const t = useTranslations('group.keep-apart.rows');
  const nameOf = (id: string) => members.find((m) => m.id === id)?.name ?? '?';
  const replace = (index: number, ids: string[]) => onChange(rows.map((row, i) => (i === index ? ids : row)));

  return (
    <>
      {rows.map((row, index) => {
        const others = members.filter((m) => !row.includes(m.id));
        const label = t('label', { number: index + 1 });
        return (
          <div key={index} role="group" aria-label={label} className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2.5 rounded-xl border-(length:--border-width) border-outline bg-white px-4 py-3.5">
              <span aria-hidden="true" className="mr-1 font-hand text-[24px] font-bold text-primary">
                {label}
              </span>
              {row.map((id) => (
                <span key={id} className="inline-flex h-[38px] items-center gap-1.5 rounded-full border-2 border-outline bg-surface pr-1.5 pl-3.5 text-[15px] font-black">
                  {nameOf(id)}
                  <button
                    type="button"
                    aria-label={t('remove-person-from', { name: nameOf(id), row: label })}
                    className="grid size-7 place-items-center rounded-full hover:bg-page"
                    onClick={() => replace(index, row.filter((r) => r !== id))}
                  >
                    <X aria-hidden="true" className="size-4" strokeWidth={2.8} />
                  </button>
                </span>
              ))}
              {others.length > 0 && (
                <select
                  aria-label={t('add-person-to', { row: label })}
                  value=""
                  onChange={(event) => event.target.value && replace(index, [...row, event.target.value])}
                  className="h-[38px] cursor-pointer appearance-none rounded-full border-2 border-dashed border-[#8a735c] bg-transparent px-3.5 text-[14px] font-black text-muted"
                >
                  <option value="">{t('add-person-short')}</option>
                  {others.map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.name}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                aria-label={t('remove-row', { row: label })}
                className="ml-auto grid size-10 place-items-center rounded-[10px] text-red-dark hover:bg-page"
                onClick={() => onChange(rows.filter((_, i) => i !== index))}
              >
                <Trash2 aria-hidden="true" className="size-5" strokeWidth={2.2} />
              </button>
            </div>
            {row.length < 2 && <p className="text-[14px] font-bold text-muted">{t('needs-two')}</p>}
          </div>
        );
      })}
      <button
        type="button"
        disabled={members.length < 2}
        onClick={() => onChange([...rows, []])}
        className="inline-flex h-12 items-center gap-2 self-start rounded-xl border-(length:--border-width) border-dashed border-outline px-[18px] text-[15px] font-black disabled:border-line disabled:text-muted"
      >
        <Plus aria-hidden="true" className="size-[18px]" strokeWidth={2.8} />
        {t('add')}
      </button>
    </>
  );
};
