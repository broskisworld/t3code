# Crews fork

An unofficial personal fork of T3 Code, not affiliated with or endorsed by T3 Tools, Inc. It adds one page, **Agent Config**, opened from the sidebar's bottom buttons or the command palette. Its **Dashboard** tab shows a page served on the same machine at `http://127.0.0.1:4717/`, whose design lives there, so changing it needs no rebuild here. Its **Usage** tab is the app's own usage view. The sidebar's Pull requests, Issues and Usage buttons are gone; the command palette still opens all three.

## Messages from the dashboard

The dashboard can post two messages to its parent window. Anything from another origin, or malformed, is ignored.

```js
// The standing role threads. A role thread is titled exactly "<project name> <role>".
parent.postMessage(
  {
    source: "crews-dashboard",
    type: "roster",
    projects: [{ name: "Acme", roles: ["steer", "lead"], steer: "steer" }],
  },
  "*",
);
// Opens the thread titled "Acme lead".
parent.postMessage({ source: "crews-dashboard", type: "open", project: "Acme", role: "lead" }, "*");
```

The last roster is kept on this device. Its threads show in the sidebar as one short line with the role name and status icon, and in full while open. The steer role, `steer` unless named, has an asterisk.

The app also reads the roster by itself at start and every five minutes, by loading the dashboard in a hidden frame until it posts one. If nothing is served, or `projects` is empty, the last roster stays. To turn the short lines off, send a project with no roles.

## Pins follow a moved thread

Continuing a thread on another machine makes a new, unpinned thread there and leaves the pin on the hidden old copy. This fork then pins the new thread and unpins the old one, once per move, however the move was started. Unpin the new thread and it stays unpinned.

It works while the app is connected to both machines. A new thread that is already settled or snoozed waits, because pinning would bring it back. The server already carries the thread's group. It does not carry linked pull requests and issues, or the "don't auto-settle" choice.

## Use it

To use it, choose **View → Use Custom Frontend…** in the desktop app and pick this checkout's `apps/web/dist`. **View → Restore Bundled Frontend** goes back. See [custom frontends](./custom-frontends.md).

## After the desktop app updates

```sh
scripts/crews-update.sh
```

This rebases `jbosley/crews` onto the release tag of the installed app, builds, runs the web checks and pushes to the fork. Pass a tag, such as `v0.1.18`, to choose another release. The window reloads as soon as the build lands, before the checks finish.

**If you're an agent finishing a stopped run**, fix what the message names, commit (or `git rebase --continue`), and run the script again with the same tag. It continues from the rebased branch.

- The fork's changes to upstream files are small: `SidebarChrome.tsx` (button and hidden entries), `SidebarThreadRow.tsx` (one early return for role threads and the steer mark), `mainAppLocation.ts`, `CommandPalette.tsx`, one import in `UsagePage.tsx` and `CrewsBackground` in `routes/__root.tsx`. They sit away from the ends of lists, where upstream adds its own. Everything else is in `components/crews/` and `routes/_chat.crews.tsx`.
- `crewsRoleRow` repeats the wrapper elements of the full row in `SidebarThreadRow.tsx`. If upstream adds a handler or attribute to that row, add it to the early return too.
- `routeTree.gen.ts` is generated. The script keeps upstream's copy in the rebase, then commits the one the build writes.
- From v0.1.18, `SidebarUpdatePill.browser.test.tsx` counts the buttons at the bottom of the sidebar. This fork removes three and adds one, so lower both counts by two (6 to 4, and 7 to 5).
- The page is English only, so the translation catalogs stay the same as upstream's.
- Never push to `upstream`, and keep private names and data out of this public repository.
