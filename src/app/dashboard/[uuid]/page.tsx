import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { getSiteByUuid, getDashboardData } from "@/application/site-service";
import { getUserByClerkId } from "@/application/user-service";
import SiteDashboard from "@/components/dashboard/site-dashboard";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function PrivateSiteDashboardPage({
  params,
}: {
  params: Promise<{ uuid: string }>;
}) {
  const { uuid } = await params;
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  const site = await getSiteByUuid(uuid);
  if (!site) notFound();

  if (site.userId) {
    const user = await getUserByClerkId(userId);
    const isOwner = user && user.id === site.userId;
    if (!isOwner) notFound();
  }

  const data = await getDashboardData(uuid);
  if (!data) notFound();

  return <SiteDashboard data={data} />;
}
