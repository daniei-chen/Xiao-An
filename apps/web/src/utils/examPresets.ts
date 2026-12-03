export interface ExamPreset {
  id: string;
  name: string;
  date: string; // YYYY-MM-DD
  tag: string;
  isEstimated: boolean;
}

function formatYmd(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function startOfToday(now = new Date()): number {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
}

/** Find the last occurrence of weekday (0=Sun..6=Sat) in a given month (1..12). */
function lastWeekdayOfMonth(year: number, month: number, weekday: number): Date {
  const lastDay = new Date(year, month, 0);
  const diff = (lastDay.getDay() - weekday + 7) % 7;
  return new Date(year, month - 1, lastDay.getDate() - diff);
}

function nextOccurrence(computeForYear: (y: number) => Date, now = new Date()): Date {
  const y = now.getFullYear();
  const today = startOfToday(now);
  const thisYear = computeForYear(y);
  if (thisYear.getTime() >= today) return thisYear;
  return computeForYear(y + 1);
}

/**
 * Generate accurate upcoming civil service & public institution exam presets:
 * - 安徽省考: March 14th (public subjects on 14th; professional subjects scheduled separately)
 * - 上半年事业单位联考: last Saturday of March
 * - 下半年事业单位联考: last Saturday of October
 * - 国家公务员考试 (国考): last Sunday of November (named after following year)
 */
export function getUpcomingExamPresets(now = new Date()): ExamPreset[] {
  const provDate = nextOccurrence((y) => new Date(y, 2, 14), now);
  const shiyeH1Date = nextOccurrence((y) => lastWeekdayOfMonth(y, 3, 6), now);
  const shiyeH2Date = nextOccurrence((y) => lastWeekdayOfMonth(y, 10, 6), now);
  const guokaoDate = nextOccurrence((y) => lastWeekdayOfMonth(y, 11, 0), now);

  const provY = provDate.getFullYear();
  const h1Y = shiyeH1Date.getFullYear();
  const h2Y = shiyeH2Date.getFullYear();
  const guokaoTitleYear = guokaoDate.getFullYear() + 1;

  return [
    {
      id: 'anhui',
      name: `${provY}安徽省考`,
      date: formatYmd(provY, 3, 14),
      tag: '预计3月14日 · 以公告为准',
      isEstimated: true,
    },
    {
      id: 'shiye_h1',
      name: `${h1Y}上·事业联考`,
      date: formatYmd(h1Y, shiyeH1Date.getMonth() + 1, shiyeH1Date.getDate()),
      tag: '预计3月末周末',
      isEstimated: true,
    },
    {
      id: 'guokao',
      name: `${guokaoTitleYear}国考笔试`,
      date: formatYmd(guokaoDate.getFullYear(), guokaoDate.getMonth() + 1, guokaoDate.getDate()),
      tag: '预计11月末周日',
      isEstimated: true,
    },
    {
      id: 'shiye_h2',
      name: `${h2Y}下·事业联考`,
      date: formatYmd(h2Y, shiyeH2Date.getMonth() + 1, shiyeH2Date.getDate()),
      tag: '预计10月末周六',
      isEstimated: true,
    },
  ];
}

export function computeDaysUntil(ymd?: string, now = new Date()): number | null {
  if (!ymd) return null;
  const parts = ymd.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;
  const target = new Date(parts[0], parts[1] - 1, parts[2]);
  if (Number.isNaN(target.getTime())) return null;
  return Math.ceil((target.getTime() - startOfToday(now)) / 86400_000);
}
