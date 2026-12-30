import { translations } from "@gamerr/kit";
import { cs } from "./cs.ts";
import { en } from "./en.ts";
import { hr } from "./hr.ts";

export type { Text } from "./en.ts";
export const texts = translations({ en, hr, cs });
