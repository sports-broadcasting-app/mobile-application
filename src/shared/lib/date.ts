const WEEKDAYS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const WEEKDAY_NAMES = [
  'domingo',
  'segunda-feira',
  'terça-feira',
  'quarta-feira',
  'quinta-feira',
  'sexta-feira',
  'sábado',
];
const DAY_MS = 24 * 60 * 60 * 1000;

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/** Bounds of the device's calendar day, as instants. */
export function getDayBounds(date: Date): { start: number; end: number } {
  return { start: addDays(date, 0).getTime(), end: addDays(date, 1).getTime() };
}

export function formatTime(isoDate: string): string {
  const date = new Date(isoDate);
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function formatDay(date: Date): string {
  return `${WEEKDAYS[date.getDay()]}, ${pad(date.getDate())}/${pad(date.getMonth() + 1)}`;
}

/** "qui 19": weekday and day of month, for lists of the coming days. */
export function formatShortDay(date: Date): string {
  return `${WEEKDAYS[date.getDay()]} ${date.getDate()}`;
}

/** "22/11": day and month of an instant, in local time. */
export function formatDayMonth(isoDate: string): string {
  const date = new Date(isoDate);
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}`;
}

export function formatMatchDate(isoDate: string): string {
  return `${formatDay(new Date(isoDate))} - ${formatTime(isoDate)}`;
}

export function formatRelativeSync(syncedAt: number, now: number): string {
  const minutes = Math.floor((now - syncedAt) / 60000);
  if (minutes < 1) return 'Atualizado agora';
  if (minutes < 60) return `Atualizado há ${minutes} min`;
  if (now - syncedAt < DAY_MS) {
    return `Atualizado há ${Math.floor(minutes / 60)} h`;
  }
  return `Atualizado em ${formatDay(new Date(syncedAt))}`;
}

/**
 * The day as people say it, for the Jogos header: "Ontem", "Hoje", "Amanhã",
 * then the weekday ("Terça", "Sábado").
 */
export function formatDayName(date: Date, offset: number): string {
  if (offset === -1) return 'Ontem';
  if (offset === 0) return 'Hoje';
  if (offset === 1) return 'Amanhã';
  const name = (WEEKDAY_NAMES[date.getDay()] ?? '').replace('-feira', '');
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/** "quinta-feira, 26/11", for screen readers. */
export function formatLongDay(date: Date): string {
  return `${WEEKDAY_NAMES[date.getDay()]}, ${pad(date.getDate())}/${pad(date.getMonth() + 1)}`;
}
