import { redirect } from "next/navigation";

export default function LegacyOrganizerCreateRedirect() {
  redirect("/women-events/host/create-event");
}
