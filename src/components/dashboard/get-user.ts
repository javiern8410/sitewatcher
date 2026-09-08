import { currentUser } from "@clerk/nextjs/server";

export interface DashboardUser {
  id: string;
  name: string | null;
  firstName: string | null;
  email: string | null;
  imageUrl: string | null;
}

export async function getDashboardUser(): Promise<DashboardUser | null> {
  try {
    const user = await currentUser();
    if (!user) return null;
    return {
      id: user.id,
      name:
        user.fullName ??
        user.firstName ??
        user.username ??
        user.primaryEmailAddress?.emailAddress ??
        null,
      firstName: user.firstName ?? null,
      email:
        user.primaryEmailAddress?.emailAddress ??
        user.emailAddresses?.[0]?.emailAddress ??
        null,
      imageUrl: user.imageUrl ?? null,
    };
  } catch {
    return null;
  }
}