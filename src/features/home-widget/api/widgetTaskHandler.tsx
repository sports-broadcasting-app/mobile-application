import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import { renderWidget } from '../ui/AndroidWidgets';
import { readWidgetPayload } from './widgetStorage';

/**
 * Android asks the app (headless, the app may be closed) to draw a widget
 * when it is added, resized or due for its periodic update: it is drawn
 * from the payload the app last wrote. Taps open deep links on their own
 * (`OPEN_URI`), so there is nothing to do on a click.
 */
export async function widgetTaskHandler({
  widgetInfo,
  widgetAction,
  renderWidget: render,
}: WidgetTaskHandlerProps): Promise<void> {
  if (widgetAction === 'WIDGET_DELETED' || widgetAction === 'WIDGET_CLICK') {
    return;
  }
  const payload = await readWidgetPayload();
  render(
    renderWidget(widgetInfo.widgetName, payload, Date.now(), widgetInfo.height),
  );
}
