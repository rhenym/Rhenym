import * as plugin from '@tauri-apps/plugin-clipboard-manager';

/**
 * In the Android app the clipboard goes through `MainActivity`: the plugin reads it there, but its answer does not
 * survive the shrinking of the release build, so nothing would be pasted.
 */
export const readText = async (): Promise<string> =>
  window.NymAndroid?.readClipboard ? window.NymAndroid.readClipboard() : plugin.readText();

export const writeText = async (text: string): Promise<void> => {
  if (window.NymAndroid?.writeClipboard) window.NymAndroid.writeClipboard(text);
  else await plugin.writeText(text);
};
