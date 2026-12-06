/** "Daniels", "Jonas'", "Daniel's": a first name as owner, for titles like "Daniels Wunschzettel". */
export const ownerName = (name: string, locale: string): string => {
  const first = name.trim().split(/\s+/)[0] ?? name;
  if (locale === 'de') return /[sßxz]$/i.test(first) ? `${first}’` : `${first}s`;
  return /s$/i.test(first) ? `${first}’` : `${first}’s`;
};
