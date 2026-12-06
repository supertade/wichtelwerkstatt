import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useTRPC } from '@/lib/client/trpc';
import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { SharePanel } from './share-panel';
import { useInvalidateGroup } from './use-invalidate-group';

type InvitePeopleProps = {
  slug: string;
  groupName: string;
  /** No link, or turned off: says so, with a button for a new one, instead of the link row. */
  joinLink: { token: string; revoked: boolean } | undefined;
  /** Right after creating, copying is the screen's main action. */
  primary?: boolean;
  /** Under the link row, e.g. the link settings. */
  linkExtra?: ReactNode;
  /** The wide settings' link row (design/wichtelpost-web WebEinstellungen). */
  wide?: boolean;
};

/** The organizer's way to get people in, wherever they invite: the join link or its QR code. */
export const InvitePeople = ({ slug, groupName, joinLink, primary, linkExtra, wide }: InvitePeopleProps) => {
  const t = useTranslations('group.share');
  const trpc = useTRPC();
  const invalidate = useInvalidateGroup(slug);
  const regenerate = useMutation(trpc.join.regenerateLink.mutationOptions({ onSuccess: invalidate }));

  return (
    <div className={wide ? 'flex flex-col gap-3.5' : 'flex flex-col gap-4'}>
      {joinLink && !joinLink.revoked ? (
        <SharePanel slug={slug} token={joinLink.token} groupName={groupName} primary={primary} wide={wide} />
      ) : (
        <Alert>
          <AlertDescription>{t('revoked')}</AlertDescription>
          <Button
            variant="neutral"
            size="sm"
            className="col-start-2 mt-2 justify-self-start"
            disabled={regenerate.isPending}
            onClick={() => regenerate.mutate({ groupSlug: slug })}
          >
            {t('settings.regenerate')}
          </Button>
        </Alert>
      )}
      {linkExtra}
    </div>
  );
};
