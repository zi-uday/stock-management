import { redirect } from "next/navigation";
import { cookies } from "next/headers";

export default async function Home() {
  const last = (await cookies()).get("last_business")?.value;
  redirect(`/${last === "manyana" ? "manyana" : "drip"}`);
}
