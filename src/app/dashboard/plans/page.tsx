import { auth } from "@clerk/nextjs/server";
import { getUserByClerkId } from "@/application/user-service";
import { getDashboardUser } from "@/components/dashboard/get-user";
import { PlansDashboard } from "@/components/dashboard/plans-view";

export const dynamic = "force-dynamic";

export default async function PlansPage() {
  const { userId } = await auth();
  if (!userId) return null;

  const [user, dashUser] = await Promise.all([
    getUserByClerkId(userId),
    getDashboardUser(),
  ]);

  const plan = (user?.plan as string) ?? "free";

  return <PlansDashboard user={dashUser} currentPlan={plan} />;
}