import { translations } from "@gamerr/kit";
import { cs } from "./cs.ts";
import { en } from "./en.ts";
import { hr } from "./hr.ts";

export const texts = translations({ en, hr, cs });
export type { Text } from "./en.ts";
