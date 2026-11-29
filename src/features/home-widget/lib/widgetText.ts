import { formatShortDay, formatTime } from '@/shared/lib/date';
import { isLive, type WidgetItem } from './widgetPayload';

/** Deep links the widgets open: the app's scheme plus an Expo Router path. */
export const WIDGET_SCHEME = 'where-to-watch://';

const DAY_MS = 24 * 60 * 60 * 1000;

const startOfDay = (ms: number) => {
  const day = new Date(ms);
  day.setHours(0, 0, 0, 0);
  return day.getTime();
};

/** The list's title: "Jogos de hoje", "Amanhã" or "Jogos · qua 2". */
export function dayLabel(
  day: 'today' | 'tomorrow' | 'later',
  items: WidgetItem[],
  now: number,
): string {
  if (day === 'today') return 'Jogos de hoje';
  if (day === 'tomorrow') return 'Amanhã';
  const [first] = items;
  return first
    ? `Jogos · ${formatShortDay(new Date(first.startsAt))}`
    : formatShortDay(new Date(now));
}

/** Under a game: "Ao vivo", "Hoje · 18:30", "Amanhã · 16:00", "qua 2 · 16:00". */
export function whenLabel(item: WidgetItem, now: number): string {
  if (isLive(item, now)) return 'Ao vivo';
  const start = Date.parse(item.startsAt);
  const time = formatTime(item.startsAt);
  const days = Math.round((startOfDay(start) - startOfDay(now)) / DAY_MS);
  if (days === 0) return `Hoje · ${time}`;
  if (days === 1) return `Amanhã · ${time}`;
  return `${formatShortDay(new Date(start))} · ${time}`;
}
