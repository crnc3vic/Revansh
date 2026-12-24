import { expect, test } from "vitest";
import { appOffer } from "./app.ts";

const app = { version: "0.4.0", code: 4 };
const webView =
  "Mozilla/5.0 (Linux; Android 11; SHIELD Android TV; wv) AppleWebKit/537.36 Chrome/140.0.0.0 Safari/537.36";

test("offers the app in a browser, and only where it can be used", () => {
  const laptop = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/140.0.0.0 Safari/537.36";
  expect(appOffer(laptop, app)).toBe("get");
  expect(appOffer(laptop, null)).toBeNull();
  expect(appOffer("Mozilla/5.0 (SMART-TV; LINUX; Tizen 7.0) AppleWebKit/537.36 Chrome/94.0.4606.31", app)).toBeNull();
  expect(appOffer("Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 Chrome/94.0.4606.128", app)).toBeNull();
});

test("tells the app about a newer version, and only then", () => {
  expect(appOffer(`${webView} GamerrTV/3`, app)).toBe("update");
  expect(appOffer(`${webView} GamerrTV/4`, app)).toBeNull();
  expect(appOffer(`${webView} GamerrTV/5`, app)).toBeNull();
  // Version 0.3.1 and older.
  expect(appOffer(webView, app)).toBe("update");
});
