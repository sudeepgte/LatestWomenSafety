import { redirect } from "next/navigation";

export default function MemberAppointmentsRoot() {
  redirect("/doctors/myAppointments");
}
