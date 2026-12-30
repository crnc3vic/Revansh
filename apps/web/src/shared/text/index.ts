import { translations } from "@gamerr/kit";
import { cs } from "./cs.ts";
import { en } from "./en.ts";
import { hr } from "./hr.ts";

/** The texts of the TV and phone pages. Every language in `LANGUAGES` needs a file here. */
export const pages = translations({ en, hr, cs });
