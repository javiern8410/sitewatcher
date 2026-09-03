import { currentUser } from "@clerk/nextjs/server";

export async function getDashboardUser() {
  try {
    return await currentUser();
  } catch {
    return null;
  }
}
