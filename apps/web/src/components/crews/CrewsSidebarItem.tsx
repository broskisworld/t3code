import { useNavigate } from "@tanstack/react-router";

import { SharedTooltipTrigger } from "../ui/shared-tooltip";
import { SidebarMenuButton, SidebarMenuItem, useSidebarMobile } from "../ui/sidebar";
import { CREWS_LABEL, CrewsIcon } from "./crews";

/** Self-contained, so the sidebar itself needs one line for it. */
export function CrewsSidebarItem() {
  const navigate = useNavigate();
  const { isMobile, setOpenMobile } = useSidebarMobile();
  const open = () => {
    if (isMobile) setOpenMobile(false);
    void navigate({ to: "/crews" });
  };
  return (
    <SidebarMenuItem className="shrink-0">
      <SharedTooltipTrigger
        render={
          <SidebarMenuButton aria-label={CREWS_LABEL} onClick={open} size="icon">
            <CrewsIcon />
          </SidebarMenuButton>
        }
        label={CREWS_LABEL}
      />
    </SidebarMenuItem>
  );
}
