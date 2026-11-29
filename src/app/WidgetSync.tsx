import { useWidgetSync } from '@/features/home-widget/model/useWidgetSync';

/** Keeps the home-screen widgets in step with the app's data (renders nothing). */
export function WidgetSync() {
  useWidgetSync();
  return null;
}
