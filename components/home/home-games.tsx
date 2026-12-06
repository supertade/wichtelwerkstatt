import { cn } from '@/lib/utils';
import { Gift, Shuffle, Users } from 'lucide-react';
import { useTranslations } from 'next-intl';

const games = [
  { key: 'secretSanta', Icon: Gift, stamp: 'bg-primary text-surface', tilt: '-rotate-1 lg:-rotate-[1.2deg]' },
  { key: 'whiteElephant', Icon: Shuffle, stamp: 'bg-gold text-ink', tilt: 'rotate-[0.8deg]' },
  { key: 'conspiracy', Icon: Users, stamp: 'bg-green text-surface', tilt: '-rotate-[0.6deg]' },
] as const;

/** "Drei Sorten Post" on a green band with zigzag edges. */
export const HomeGames = () => {
  const t = useTranslations('home.games');

  return (
    <>
      <section id="games" aria-labelledby="games-title" className="relative scroll-mt-4 bg-green text-surface">
        <div aria-hidden="true" className="zigzag absolute inset-x-0 top-0 -scale-y-100 [--zigzag:var(--color-page)]" />
        <div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-5 pt-11 pb-10 lg:max-w-[1264px] lg:gap-8 lg:px-8 lg:pt-[84px] lg:pb-20">
          <div className="contents lg:flex lg:flex-wrap lg:items-end lg:justify-between lg:gap-4">
            <h2 id="games-title" className="text-[34px] leading-[1.05] lg:text-[52px] lg:leading-none">
              {t('title')}
            </h2>
            <p className="text-base leading-normal font-semibold text-[#e4f0e9] lg:max-w-[420px] lg:text-lg">{t('lead')}</p>
          </div>
          <ul className="mt-1.5 flex flex-col gap-3.5 lg:mt-0 lg:grid lg:grid-cols-[repeat(auto-fit,minmax(280px,1fr))] lg:gap-7">
            {games.map(({ key, Icon, stamp, tilt }) => (
              <li
                key={key}
                className={cn(
                  'flex items-center gap-3.5 rounded-[14px] border-(length:--border-width) border-outline bg-surface p-3.5 text-ink shadow-[4px_4px_0_var(--color-pine)] lg:flex-col lg:items-start lg:rounded-2xl lg:p-[26px] lg:shadow-[6px_6px_0_var(--color-pine)]',
                  tilt
                )}
              >
                <div aria-hidden="true" className="stamp shrink-0 p-[5px] lg:p-[7px]">
                  <div className={cn('grid h-[58px] w-[52px] place-items-center rounded-none border-2 border-outline lg:h-[86px] lg:w-[76px]', stamp)}>
                    <Icon className="size-7 lg:size-[38px]" strokeWidth={2} />
                  </div>
                </div>
                <div className="flex flex-col gap-0.5 lg:gap-3.5">
                  <h3 className="font-sans text-[19px] font-black lg:font-heading! lg:text-[28px] lg:leading-[normal] lg:font-normal">{t(`${key}.title`)}</h3>
                  <p className="text-[15px] leading-[1.4] font-semibold text-muted lg:text-[17px] lg:leading-normal">
                    {key === 'conspiracy' ? (
                      <>
                        <span className="lg:hidden">{t('conspiracy.description')}</span>
                        <span className="hidden lg:inline">{t('conspiracy.description-wide')}</span>
                      </>
                    ) : (
                      t(`${key}.description`)
                    )}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <div aria-hidden="true" className="zigzag [--zigzag:var(--color-green)]" />
    </>
  );
};
