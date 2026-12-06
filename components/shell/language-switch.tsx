import { useSetLocale } from '@/components/account/use-set-locale';
import { locales, type Locale } from '@/lib/schema/common';
import { cn } from '@/lib/utils';
import { useLocale, useTranslations } from 'next-intl';

// Endonyms: each language is named in itself, whatever the UI language.
const localeNames: Record<string, string> = {
  de: 'Deutsch',
  en: 'English',
};

/** `onDark`: the dark footer's variant (design/wichtelpost, Startseite). */
export const LanguageSwitch = ({ onDark = false }: { onDark?: boolean }) => {
  const t = useTranslations('shell');
  const current = useLocale();
  const setLocale = useSetLocale();

  return (
    <label className="flex items-center gap-3">
      {t('language')}
      <select
        value={current}
        onChange={(event) => {
          const locale = event.target.value as Locale;
          if (locales.includes(locale)) void setLocale(locale);
        }}
        className={cn(
          'h-11 rounded-md border-2 px-3 font-bold',
          onDark ? 'border-page bg-ink text-page' : 'border-outline bg-white text-ink',
        )}
      >
        {locales.map((locale) => (
          <option key={locale} value={locale} lang={locale}>
            {localeNames[locale] ?? locale}
          </option>
        ))}
      </select>
    </label>
  );
};
