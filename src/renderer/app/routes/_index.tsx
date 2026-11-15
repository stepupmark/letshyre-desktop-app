import { redirect } from "react-router";
import { getSession, routeForStep } from "@/features/session";

export async function clientLoader() {
  const { step } = await getSession();
  return redirect(routeForStep(step));
}

export default function IndexRoute() {
  return null;
}
