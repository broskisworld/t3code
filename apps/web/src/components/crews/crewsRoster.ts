import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { useSyncExternalStore } from "react";

import {
  readLocalStorageValue,
  subscribeLocalStorageKey,
  writeLocalStorageValue,
} from "../../hooks/useLocalStorage";

const NonBlank = Schema.String.check(Schema.isPattern(/\S/));

const Projects = Schema.Array(
  Schema.Struct({
    name: NonBlank,
    roles: Schema.Array(NonBlank),
    steer: Schema.optionalKey(NonBlank),
  }),
);
export type CrewsProjects = typeof Projects.Type;

const CrewsMessage = Schema.Union([
  Schema.Struct({
    source: Schema.Literal("crews-dashboard"),
    type: Schema.Literal("roster"),
    projects: Projects,
  }),
  Schema.Struct({
    source: Schema.Literal("crews-dashboard"),
    type: Schema.Literal("open"),
    project: NonBlank,
    role: NonBlank,
  }),
]);
const decodeMessage = Schema.decodeUnknownOption(CrewsMessage);

/** A message the dashboard posted, or null for anything else. */
export const parseCrewsMessage = (data: unknown) => Option.getOrNull(decodeMessage(data));

export const crewsThreadTitle = (project: string, role: string) => `${project} ${role}`;

export interface CrewsRole {
  readonly role: string;
  readonly steer: boolean;
}

export function crewsRolesByTitle(projects: CrewsProjects): ReadonlyMap<string, CrewsRole> {
  return new Map(
    projects.flatMap(({ name, roles, steer = "steer" }) =>
      roles.map((role) => [crewsThreadTitle(name, role), { role, steer: role === steer }] as const),
    ),
  );
}

const STORAGE_KEY = "t3code.crewsRoster";
const NO_PROJECTS: CrewsProjects = [];
const readRoles = () =>
  crewsRolesByTitle(readLocalStorageValue(STORAGE_KEY, NO_PROJECTS, Projects));

// Every sidebar row asks, so the stored roster is parsed once per change instead of once per row.
let roles: ReadonlyMap<string, CrewsRole> | null = null;
const listeners = new Set<() => void>();
let unsubscribeStorage: (() => void) | null = null;

function roleFor(title: string) {
  roles ??= readRoles();
  return roles.get(title) ?? null;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  unsubscribeStorage ??= subscribeLocalStorageKey(STORAGE_KEY, () => {
    roles = readRoles();
    for (const notify of listeners) notify();
  });
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    unsubscribeStorage?.();
    unsubscribeStorage = null;
    roles = null;
  };
}

/** Keeps the last good roster over an empty one, and skips an unchanged one: a write redraws rows. */
export function storeCrewsRoster(projects: CrewsProjects) {
  if (projects.length === 0) return;
  const stored = readLocalStorageValue(STORAGE_KEY, NO_PROJECTS, Projects);
  if (JSON.stringify(projects) === JSON.stringify(stored)) return;
  writeLocalStorageValue(STORAGE_KEY, projects, NO_PROJECTS, Projects);
}

/** The standing role a thread title names in the last roster the dashboard sent, or null. */
export function useCrewsRole(title: string | null): CrewsRole | null {
  const read = () => (title === null ? null : roleFor(title));
  return useSyncExternalStore(subscribe, read, read);
}
