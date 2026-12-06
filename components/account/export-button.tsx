import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toast';
import { useTRPCClient } from '@/lib/client/trpc';
import { useMutation } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { useTranslations } from 'next-intl';

export const ExportButton = ({ wide = false }: { wide?: boolean }) => {
  const t = useTranslations('account');
  const client = useTRPCClient();
  const download = useMutation({
    mutationFn: () => client.account.export.query(),
    onSuccess: (data) => {
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      const link = Object.assign(document.createElement('a'), { href: url, download: 'wichtelpost-daten.json' });
      link.click();
      URL.revokeObjectURL(url);
    },
    onError: () => toast.add({ title: t('errors.generic'), type: 'error' }),
  });

  return (
    <Button
      variant="neutral"
      className={wide ? 'h-[52px] [&_svg]:size-[18px]' : 'self-start'}
      onClick={() => download.mutate()}
      disabled={download.isPending}
    >
      <Download aria-hidden="true" strokeWidth={wide ? 2.4 : 2} />
      {t(wide ? 'export.download-wide' : 'export.download')}
    </Button>
  );
};
