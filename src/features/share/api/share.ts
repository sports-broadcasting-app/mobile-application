import { Share } from 'react-native';

/**
 * Opens the system share sheet with the text (its link included, so every
 * app keeps it). Closing the sheet or a failure is not an error to show.
 */
export async function shareMessage(message: string): Promise<void> {
  try {
    await Share.share({ message });
  } catch {
    // Nothing to do: the user is back where they were.
  }
}
