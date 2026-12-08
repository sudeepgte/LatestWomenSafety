export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { verifyDatabaseOnStartup } = await import("@/server/database/prisma");
  await verifyDatabaseOnStartup();
}
