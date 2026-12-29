import { describe, expect, it } from "vite-plus/test";

import { crewsRolesByTitle, parseCrewsMessage } from "./crewsRoster";

const roster = (projects: unknown) => ({ source: "crews-dashboard", type: "roster", projects });

describe("crewsRolesByTitle", () => {
  const roles = crewsRolesByTitle([
    { name: "Acme", roles: ["steer", "lead", "code reviewer"] },
    { name: "Big Co", roles: ["steer", "captain"], steer: "captain" },
  ]);

  it("matches only the exact project and role title", () => {
    expect(roles.get("Acme lead")).toEqual({ role: "lead", steer: false });
    expect(roles.get("Acme code reviewer")?.role).toBe("code reviewer");
    for (const title of ["Acme", "lead", "acme lead", "Acme lead 2", "Big Co lead"]) {
      expect(roles.has(title)).toBe(false);
    }
  });

  it("marks the named steer role, or the one called steer", () => {
    expect(roles.get("Acme steer")?.steer).toBe(true);
    expect(roles.get("Big Co captain")?.steer).toBe(true);
    expect(roles.get("Big Co steer")?.steer).toBe(false);
  });
});

describe("parseCrewsMessage", () => {
  it("accepts the dashboard's two messages", () => {
    const projects = [{ name: "Acme", roles: ["lead"], steer: "lead" }];
    expect(parseCrewsMessage(roster(projects))).toEqual(roster(projects));
    const open = { source: "crews-dashboard", type: "open", project: "Acme", role: "lead" };
    expect(parseCrewsMessage(open)).toEqual(open);
  });

  it.each([
    null,
    "roster",
    {},
    { ...roster([]), source: "elsewhere" },
    { ...roster([]), type: "other" },
    roster(undefined),
    roster("Acme"),
    roster([{ name: "Acme" }]),
    roster([{ name: " ", roles: ["lead"] }]),
    roster([{ name: "Acme", roles: ["lead", 1] }]),
    roster([{ name: "Acme", roles: ["lead"], steer: 1 }]),
    { source: "crews-dashboard", type: "open", project: "Acme" },
  ])("rejects %j", (data) => {
    expect(parseCrewsMessage(data)).toBeNull();
  });
});
