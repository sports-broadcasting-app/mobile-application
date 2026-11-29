import { registerWidgetTaskHandler } from 'react-native-android-widget';
import { widgetTaskHandler } from '@/features/home-widget/api/widgetTaskHandler';

/** Lets Android draw the widgets with the app closed (headless JS). */
registerWidgetTaskHandler(widgetTaskHandler);
