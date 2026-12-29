# Crews fork

An unofficial personal fork of T3 Code, not affiliated with or endorsed by T3 Tools, Inc. It adds one page, **Crews**, which shows a dashboard served on the same machine at `http://127.0.0.1:4717/`. Open it from the sidebar's bottom buttons or the command palette. The dashboard's design lives in the served page, so changing it needs no rebuild here.

To use it, choose **View → Use Custom Frontend…** in the desktop app and pick this checkout's `apps/web/dist`. **View → Restore Bundled Frontend** goes back. See [custom frontends](./custom-frontends.md).

## After the desktop app updates

```sh
scripts/crews-update.sh
```

This rebases `jbosley/crews` onto the release tag of the installed app, builds, runs the web checks and pushes to the fork. Pass a tag, such as `v0.1.18`, to choose another release. The window reloads as soon as the build lands, before the checks finish.

**If you're an agent finishing a stopped run**, fix what the message names, commit (or `git rebase --continue`), and run the script again with the same tag. It continues from the rebased branch.

- The fork's changes to upstream files are small: a button in `SidebarChrome.tsx`, a path in `mainAppLocation.ts` and an entry in `CommandPalette.tsx`. They sit away from the ends of the lists, where upstream adds its own. Everything else is in `components/crews/` and `routes/_chat.crews.tsx`.
- `routeTree.gen.ts` is generated. The script keeps upstream's copy in the rebase, then commits the one the build writes.
- From v0.1.18, `SidebarUpdatePill.browser.test.tsx` counts the buttons at the bottom of the sidebar. Raise both counts by one for the Crews button. It still fits at the narrowest width.
- The page is English only, so the translation catalogs stay the same as upstream's.
- Never push to `upstream`, and keep private names and data out of this public repository.
