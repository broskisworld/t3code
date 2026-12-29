import { createFileRoute } from "@tanstack/react-router";

import { CrewsPage } from "../components/crews/CrewsPage";

export const Route = createFileRoute("/_chat/crews")({
  component: CrewsPage,
});
