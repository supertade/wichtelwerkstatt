import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Label } from '@/components/ui/label';
import { locales, type Locale } from '@/lib/schema/common';
import { useLocale, useTranslations } from 'next-intl';
import { useSetLocale } from './use-set-locale';

const localeNames: Record<Locale, string> = { de: 'Deutsch', en: 'English' };

/** "Sprache" with its select on one line; `wide` adds a hint and the larger select of design/wichtelpost-web WebKonto. */
export const LanguageSelect = ({ wide = false }: { wide?: boolean }) => {
  const t = useTranslations('account');
  const locale = useLocale();
  const setLocale = useSetLocale();

  return (
    <div className={wide ? 'flex flex-wrap items-center justify-between gap-3.5' : 'flex items-center justify-between gap-4'}>
      {wide ? (
        <div className="flex flex-col">
          <Label htmlFor="account-language" className="text-[18px] font-black">
            {t('language.label')}
          </Label>
          <span id="account-language-hint" className="text-[14px] font-bold text-muted">
            {t('language.hint')}
          </span>
        </div>
      ) : (
        <Label htmlFor="account-language" className="text-base font-black">
          {t('language.label')}
        </Label>
      )}
      <NativeSelect
        id="account-language"
        aria-describedby={wide ? 'account-language-hint' : undefined}
        className={wide ? 'min-w-[200px] [&_select]:h-[52px] [&_select]:rounded-xl [&_select]:border-(length:--border-width) [&_select]:border-outline [&_select]:pl-3.5 [&_select]:font-extrabold' : undefined}
        value={locale}
        onChange={(event) => void setLocale(event.target.value as Locale)}
      >
        {locales.map((locale) => (
          <NativeSelectOption key={locale} value={locale} lang={locale}>
            {localeNames[locale]}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </div>
  );
};
