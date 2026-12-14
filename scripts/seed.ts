/**
 * Seed the curated starter catalog into MongoDB.
 *
 * Usage: `npm run seed` (requires `MONGODB_URI`). Safe to re-run — books
 * are upserted by `workId` and member stats are never touched.
 */
import { connectDatabase, disconnectDatabase } from "@/lib/db/connection";
import { isDatabaseConfigured } from "@/lib/db/config";
import { mongoSeedStore, seedCatalog } from "@/lib/db/seedCatalog";

async function main(): Promise<void> {
  if (!isDatabaseConfigured) {
    console.error(
      "MONGODB_URI is not set — copy .env.local.txt to .env.local and try again.",
    );
    process.exit(1);
  }

  await connectDatabase();
  const result = await seedCatalog(mongoSeedStore);
  console.log(`Seeded ${result.upserted} books into the catalog.`);
}

main()
  .then(async () => {
    await disconnectDatabase();
    process.exit(0);
  })
  .catch(async (error: unknown) => {
    console.error("Seeding failed:", error);
    await disconnectDatabase().catch(() => undefined);
    process.exit(1);
  });
