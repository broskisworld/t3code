// oxlint-disable t3code/no-untranslated-copy -- fork-only page, English on purpose (see crews.ts)
import { ExternalLinkIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { isElectron } from "~/env";

import { workspaceAreaProps } from "../../lib/workspaceFocus";
import { Button } from "../ui/button";
import { Toggle, ToggleGroup } from "../ui/toggle-group";
import { RefreshIcon } from "../ui/refresh-icon";
import { SidebarInset } from "../ui/sidebar";
import { WorkspacePageHeader } from "../WorkspacePageHeader";
import { UsagePage } from "../usage/UsagePage";
import { CREWS_LABEL, CREWS_START_COMMAND, CREWS_URL } from "./crews";
import { InlineAppModalContext } from "./CrewsUsageModal";
import { useCrewsMessages } from "./useCrewsMessages";

const PROBE_TIMEOUT_MS = 5_000;

/** Embeds the local crews dashboard. Its design lives in the served page, not here. */
export function CrewsPage() {
  const [loadCount, setLoadCount] = useState(0);
  const [showUsage, setShowUsage] = useState(false);
  const [showDashboard] = useState(() => () => setShowUsage(false));
  useCrewsMessages();

  return (
    <SidebarInset
      {...workspaceAreaProps("crews", 1)}
      className="h-dvh min-h-0 overflow-hidden overscroll-y-none"
    >
      <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-background">
        <WorkspacePageHeader electron={isElectron} className="border-b">
          <h1 className="min-w-0 truncate text-sm font-medium">{CREWS_LABEL}</h1>
          <ToggleGroup
            aria-label="Agent Config view"
            className="me-auto"
            value={[showUsage ? "usage" : "dashboard"]}
            onValueChange={(next) => next[0] && setShowUsage(next[0] === "usage")}
          >
            <Toggle value="dashboard">Dashboard</Toggle>
            <Toggle value="usage">Usage</Toggle>
          </ToggleGroup>
          {showUsage ? null : (
            <>
              <Button size="sm" variant="ghost" onClick={() => setLoadCount((count) => count + 1)}>
                <RefreshIcon />
                Reload
              </Button>
              <Button
                size="sm"
                variant="ghost"
                render={<a href={CREWS_URL} target="_blank" rel="noopener noreferrer" />}
              >
                <ExternalLinkIcon />
                Open in browser
              </Button>
            </>
          )}
        </WorkspacePageHeader>
        {/* Hidden rather than unmounted, so coming back does not load the dashboard again. */}
        <div className={showUsage ? "hidden" : "flex min-h-0 flex-1 flex-col"}>
          <CrewsDashboard key={loadCount} />
        </div>
        {showUsage ? (
          <InlineAppModalContext value={showDashboard}>
            <UsagePage />
          </InlineAppModalContext>
        ) : null}
      </div>
    </SidebarInset>
  );
}

function CrewsDashboard() {
  const [status, setStatus] = useState<"checking" | "up" | "down">("checking");

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- an iframe reports no error when its address refuses the connection, so ask first
  useEffect(() => {
    let current = true;
    // The dashboard sends no CORS headers: the opaque answer only says that something is there.
    fetch(CREWS_URL, {
      mode: "no-cors",
      cache: "no-store",
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    }).then(
      () => current && setStatus("up"),
      () => current && setStatus("down"),
    );
    return () => {
      current = false;
    };
  }, []);

  if (status === "checking") return null;
  if (status === "up") {
    return (
      <iframe
        title={CREWS_LABEL}
        src={CREWS_URL}
        // oxlint-disable-next-line react/iframe-missing-sandbox -- the dashboard is another origin than the app, so the pair cannot reach the app or lift its own sandbox
        sandbox="allow-scripts allow-same-origin allow-forms allow-downloads allow-popups allow-popups-to-escape-sandbox"
        className="min-h-0 w-full flex-1 border-0"
      />
    );
  }
  return (
    <div className="m-auto flex max-w-md flex-col gap-3 p-6 text-center text-sm text-muted-foreground">
      <p>The crews dashboard is not running at {CREWS_URL}. Start it, then reload:</p>
      <code className="select-all rounded-md bg-muted px-3 py-2 text-foreground">
        {CREWS_START_COMMAND}
      </code>
    </div>
  );
}
