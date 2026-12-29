import { AsteriskIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

import { cn } from "~/lib/utils";
import { textDirection } from "~/textDirection";

import { ThreadHoverCardTrigger } from "../ThreadHoverCard";
import type { CrewsRole } from "./crewsRoster";

type DataAttributes = { readonly [name: `data-${string}`]: string | undefined };

export function CrewsSteerMark() {
  return (
    <AsteriskIcon
      aria-hidden
      data-testid="crews-steer-mark"
      className="me-0.5 inline size-3.5 shrink-0 -translate-y-px text-primary"
      strokeWidth={3}
    />
  );
}

/**
 * A role thread's sidebar row as one short line: project icon, role name and status icon.
 * A plain function that returns the elements the full row has, in the same places, so opening the
 * thread changes the row in place and it keeps its focus, drag and double-click.
 */
export function crewsRoleRow(input: {
  role: CrewsRole;
  variant: "card" | "slim" | "folder" | "folder-multiline" | "outline";
  item: ComponentProps<"li"> & DataAttributes;
  surface: ComponentProps<"div"> & DataAttributes;
  /** Draws the group's connector line, as the full row of a grouped thread does. */
  rail: boolean;
  lastInGroup: boolean | undefined;
  activeGroup: boolean | undefined;
  card: ReactNode;
  cardDisabled: boolean | undefined;
  icon: ReactNode;
  receded: boolean;
  end: ReactNode;
}) {
  const { role, variant, item, surface } = input;
  const isCard = variant === "card";
  // On a grouped row the item stays unclipped, because its connector crosses the gap above it.
  const skipOffscreen = "[contain-intrinsic-size:auto_--spacing(6)] [content-visibility:auto]";
  const row = (
    <ThreadHoverCardTrigger
      card={input.card}
      disabled={input.cardDisabled}
      render={
        <div
          role="button"
          tabIndex={0}
          data-testid="sidebar-row-crews-role"
          {...surface}
          className={cn(
            surface.className,
            "flex h-6 items-center",
            variant === "outline" && skipOffscreen,
            isCard ? "gap-1.5 px-(--sidebar-row-content-inset)" : "gap-2.5 px-2.5",
            variant === "outline" && "ps-3",
          )}
        />
      }
    >
      {input.icon}
      <span
        className={cn(
          "min-w-0 flex-1 truncate text-start text-sm",
          input.receded ? "font-normal" : "font-medium",
        )}
        dir={textDirection(role.role)}
      >
        {role.steer ? <CrewsSteerMark /> : null}
        {role.role}
      </span>
      {input.end}
    </ThreadHoverCardTrigger>
  );
  const itemProps = {
    ...item,
    className: cn("list-none", variant !== "outline" && skipOffscreen, item.className),
  };
  // The full row's second child is its surface, except on a card.
  return isCard ? (
    <li {...itemProps}>{row}</li>
  ) : (
    <li {...itemProps}>
      {input.rail ? (
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute start-3 -top-px bottom-0 w-2 text-sidebar-foreground",
            input.activeGroup ? "opacity-40" : "opacity-20",
          )}
        >
          {input.lastInGroup ? null : (
            <span className="absolute inset-y-0 start-0 w-px bg-current" />
          )}
          <span className="absolute start-0 top-0 h-[calc(--spacing(3)+1px)] w-full rounded-es border-s border-b border-current" />
        </span>
      ) : null}
      {row}
    </li>
  );
}
