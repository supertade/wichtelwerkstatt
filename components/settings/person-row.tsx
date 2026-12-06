import { knownAppError } from '@/components/group/app-error-code';
import type { GroupMember } from '@/components/group/group-data';
import { avatarFillFor, PersonAvatar } from '@/components/group/person-avatar';
import { useInvalidateGroup } from '@/components/group/use-invalidate-group';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Field, FieldLabel } from '@/components/ui/field';
import { toast } from '@/components/ui/toast';
import { useTRPC } from '@/lib/client/trpc';
import { cn } from '@/lib/utils';
import type { EditionKind, EditionStatus } from '@/lib/schema/edition';
import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { RemovePersonDialog } from './remove-person-dialog';
import { settingsErrorKey } from './settings-error';

type PersonRowProps = {
  groupSlug: string;
  editionTitle: string;
  person: GroupMember;
  isMe: boolean;
  /** The viewer owns the group: names organizers and hands over ownership. */
  isOwner: boolean;
  /** Before the draw: tick in or out of this edition. */
  ticked?: { checked: boolean; busy: boolean; onChange: (checked: boolean) => void };
  editionStatus: EditionStatus;
  editionKind: EditionKind;
  /** Everyone in the group, to name who'd be stuck when a removal is refused. */
  members: GroupMember[];
  /** design/wichtelpost-web WebEinstellungen: round avatar, pill badges, outlined buttons. */
  wide?: boolean;
};

/** The wide rows' 44px buttons; `danger` is outlined in red. */
const wideButton = 'h-11 rounded-[10px] px-3.5 text-[14px] shadow-none!';
const wideDanger = cn(wideButton, 'border-red-dark bg-transparent text-red-dark');
const pill = 'rounded-full border-2 border-outline px-2.5 py-0.5 text-[12px] font-black';

/** One person in the settings: status, in this edition, roles, remove. */
export const PersonRow = ({ groupSlug, editionTitle, person, isMe, isOwner, ticked, editionStatus, editionKind, members, wide = false }: PersonRowProps) => {
  const t = useTranslations('settings.people');
  const tErrors = useTranslations('settings.errors');
  const tGroup = useTranslations('group.people');
  const trpc = useTRPC();
  const invalidateGroup = useInvalidateGroup(groupSlug);
  const setOrganizer = useMutation(
    trpc.settings.setOrganizer.mutationOptions({
      onSuccess: (_, { organizer }) => {
        toast.add({ title: t(organizer ? 'made-organizer' : 'unmade-organizer', { name: person.name }), type: 'success' });
        void invalidateGroup();
      },
      onError: (error) => toast.add({ title: tErrors(settingsErrorKey(error)), type: 'error' }),
    })
  );
  const canOrganize = isOwner && person.status === 'joined' && person.hasAccount && person.role !== 'owner';
  const removable = !isMe && (person.role === 'member' || (person.role === 'organizer' && isOwner));
  const actions = (
    <>
      {canOrganize && (
        <Button
          variant="neutral"
          size="sm"
          className={wide ? wideButton : undefined}
          disabled={setOrganizer.isPending}
          onClick={() => setOrganizer.mutate({ groupSlug, memberId: person.id, organizer: person.role === 'member' })}
        >
          {t(person.role === 'member' ? 'make-organizer' : 'unmake-organizer')}
        </Button>
      )}
      {canOrganize && person.role === 'organizer' && <MakeOwnerDialog groupSlug={groupSlug} person={person} triggerClassName={wide ? wideButton : undefined} />}
      {removable && (
        <RemovePersonDialog
          groupSlug={groupSlug}
          person={person}
          editionStatus={editionStatus}
          editionKind={editionKind}
          members={members}
          triggerClassName={wide ? wideDanger : undefined}
        />
      )}
    </>
  );

  if (wide) {
    return (
      <li className="flex flex-wrap items-center gap-x-4 gap-y-3 py-[18px]">
        <span aria-hidden="true" className={cn('grid size-12 flex-none place-items-center rounded-full border-(length:--border-width) border-outline font-heading text-[20px]', avatarFillFor(person.id, person.avatarColor))}>
          {person.name.trim().slice(0, 1).toUpperCase()}
        </span>
        <div className="flex min-w-0 flex-[1_1_220px] flex-col gap-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-[17px] font-black break-all">{person.name}</span>
            {person.role !== 'member' && <span className={cn(pill, 'bg-gold')}>{tGroup(person.role)}</span>}
            {isMe && <span className={cn(pill, 'bg-surface')}>{tGroup('you')}</span>}
            {person.status !== 'joined' && <span className={cn(pill, 'bg-coral')}>{tGroup(`status.${person.status}`)}</span>}
          </span>
          {person.email && person.email !== person.name && <span className="text-[14px] font-bold break-all text-muted">{person.email}</span>}
          {ticked && (
            <label className="inline-flex items-center gap-2 self-start text-[14px] font-extrabold">
              <input
                type="checkbox"
                checked={ticked.checked}
                disabled={ticked.busy}
                aria-label={t('ticked-label', { name: person.name, edition: editionTitle })}
                onChange={(event) => ticked.onChange(event.target.checked)}
                className="size-5 accent-green"
              />
              {t('ticked-wide', { edition: editionTitle })}
            </label>
          )}
        </div>
        {(canOrganize || removable) && <div className="flex flex-wrap gap-2">{actions}</div>}
      </li>
    );
  }

  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
      <PersonAvatar id={person.id} name={person.name} color={person.avatarColor} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-semibold break-all">{person.name}</span>
          {person.role !== 'member' && <Badge variant="yellow">{tGroup(person.role)}</Badge>}
          {isMe && <Badge>{tGroup('you')}</Badge>}
          {person.status !== 'joined' && <Badge variant="coral">{tGroup(`status.${person.status}`)}</Badge>}
        </div>
        {person.email && person.email !== person.name && <span className="text-sm text-muted break-all">{person.email}</span>}
        {ticked && (
          <Field orientation="horizontal" className="w-auto">
            <Checkbox
              id={`ticked-${person.id}`}
              aria-label={t('ticked-label', { name: person.name, edition: editionTitle })}
              checked={ticked.checked}
              disabled={ticked.busy}
              onCheckedChange={(checked) => ticked.onChange(checked)}
            />
            <FieldLabel htmlFor={`ticked-${person.id}`}>{t('ticked', { edition: editionTitle })}</FieldLabel>
          </Field>
        )}
      </div>
      <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
        {actions}
      </div>
    </li>
  );
};

const MakeOwnerDialog = ({ groupSlug, person, triggerClassName }: { groupSlug: string; person: GroupMember; triggerClassName?: string }) => {
  const t = useTranslations('settings');
  const trpc = useTRPC();
  const invalidateGroup = useInvalidateGroup(groupSlug);
  const transfer = useMutation(
    trpc.settings.transferOwnership.mutationOptions({
      onSuccess: () => {
        toast.add({ title: t('people.made-owner', { name: person.name }), type: 'success' });
        void invalidateGroup();
      },
    })
  );

  return (
    <Dialog>
      <DialogTrigger render={<Button variant="neutral" size="sm" className={triggerClassName} />}>{t('people.make-owner')}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('people.make-owner-title', { name: person.name })}</DialogTitle>
          <DialogDescription>{t('people.make-owner-description', { name: person.name })}</DialogDescription>
        </DialogHeader>
        {transfer.error && (
          <p role="alert" className="text-danger">
            {t(`errors.${settingsErrorKey(transfer.error)}`)}
          </p>
        )}
        <DialogFooter>
          <DialogClose render={<Button variant="neutral" />}>{t('people.cancel')}</DialogClose>
          <Button disabled={transfer.isPending} onClick={() => transfer.mutate({ groupSlug, memberId: person.id })}>
            {t('people.make-owner-confirm', { name: person.name })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
