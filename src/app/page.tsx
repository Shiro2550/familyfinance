import { redirect } from "next/navigation";
import { getSessionUserId } from "@/lib/dal";

export default async function Home() {
  const userId = await getSessionUserId();
  redirect(userId ? "/panel" : "/login");
}
