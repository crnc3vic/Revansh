import { readFileSync } from "node:fs";
import { basename, join } from "node:path";

export interface AppFile {
  /** For people, such as 0.4.0. */
  version: string;
  /** For comparing. It grows with every release. */
  code: number;
  file: string;
}

/**
 * The Android TV app in this folder, or null when it holds none that a TV could install. The folder is what
 * the Android build writes. It is read every time, so a new version needs no restart.
 */
export function appIn(folder: string): AppFile | null {
  try {
    const { elements } = JSON.parse(readFileSync(join(folder, "output-metadata.json"), "utf8"));
    const { versionName, versionCode, outputFile } = elements[0];
    if (!/^[\w.-]+$/.test(versionName) || !Number.isInteger(versionCode)) return null;
    const file = basename(outputFile);
    if (!file.endsWith(".apk") || file.endsWith("-unsigned.apk")) return null;
    return { version: versionName, code: versionCode, file: join(folder, file) };
  } catch {
    return null;
  }
}
