export function formatDate(value: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(value));
}

export function formatKd(kills?: number | null, deaths?: number | null): string | null {
  if (kills == null || deaths == null) {
    return null;
  }

  return (kills / Math.max(deaths, 1)).toFixed(2);
}

/** Exhibit A, B, C... */
export function exhibitLetter(index: number): string {
  return String.fromCharCode(65 + index);
}
