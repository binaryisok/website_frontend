import type { paths as Voice } from "./voice";
import type { paths as Auth } from "./auth";
import type { paths as Tutor } from "./tutor";
import type { paths as Accounts } from "./accounts";
import type { paths as Study } from "./study";
export type paths = Auth & Accounts & Study & Tutor & Voice;
