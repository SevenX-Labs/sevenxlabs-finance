/** The year a date's financial year starts in: Feb 2027 is 2026 for April–March. */
export function fiscalYearOf(year: number, month: number, startMonth: number): number {
  return month + 1 >= startMonth ? year : year - 1;
}

export function fiscalYearLabel(year: number, startMonth: number): string {
  return startMonth === 1
    ? String(year)
    : `FY ${year}-${String((year + 1) % 100).padStart(2, "0")}`;
}
