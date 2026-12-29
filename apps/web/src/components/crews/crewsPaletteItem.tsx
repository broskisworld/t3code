import { ITEM_ICON_CLASS, type CommandPaletteActionItem } from "../CommandPalette.logic";
import { CrewsIcon } from "./crews";

export const crewsPaletteItem = (open: () => Promise<void>): CommandPaletteActionItem => ({
  kind: "action",
  value: "action:crews",
  searchTerms: ["agent config", "crews", "crew", "agents", "dashboard"],
  // oxlint-disable-next-line t3code/no-untranslated-copy -- fork-only page, English on purpose (see crews.ts)
  title: "Open Agent Config",
  icon: <CrewsIcon className={ITEM_ICON_CLASS} />,
  run: open,
});
