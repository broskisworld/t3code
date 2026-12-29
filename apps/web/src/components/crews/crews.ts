// Fork-only page, kept in English so the generated translation catalogs never conflict on a rebase.
export { FactoryIcon as CrewsIcon } from "lucide-react";

export const CREWS_LABEL = "Agent Config";
export const CREWS_URL = "http://127.0.0.1:4717/";
export const CREWS_START_COMMAND = "~/.agent-config/crew/dashboard/serve.sh";

/** Optional navigation entries this fork leaves out of the sidebar's bottom row. */
export const CREWS_HIDDEN_ENTRIES: ReadonlyArray<string> = ["pullRequests", "issues", "usage"];
