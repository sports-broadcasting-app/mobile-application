import { ExtensionStorage } from '@bacons/apple-targets';
import type { WidgetPayload } from '../lib/widgetPayload';

/**
 * Shared with the WidgetKit extension (targets/widget): the App Group in
 * app.json and targets/widget/expo-target.config.js. The widget decodes the
 * JSON under `PAYLOAD_KEY` (targets/widget/Payload.swift).
 */
export const APP_GROUP = 'group.com.diego-serrat.wheretowatch';
export const PAYLOAD_KEY = 'payload';

const storage = new ExtensionStorage(APP_GROUP);

/** Hands the payload to the widgets and asks iOS to redraw them. */
export async function writeWidgets(payload: WidgetPayload): Promise<void> {
  storage.set(PAYLOAD_KEY, JSON.stringify(payload));
  ExtensionStorage.reloadWidget();
}
