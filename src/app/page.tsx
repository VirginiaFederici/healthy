import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { HOME_PATH, LOGIN_PATH } from "@/lib/routes";

export default async function Root() {
  redirect((await getUser()) ? HOME_PATH : LOGIN_PATH);
}
