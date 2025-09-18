import { migrateYear } from "./service/migrationService.js";

async function run() {
  const totalStartTime = new Date();
  console.log(`====================================`);
  console.log(`ELASTICSEARCH MIGRATION STARTED`);
  console.log(`====================================`);
  console.log(`Total Start Time: ${totalStartTime.toLocaleString()}`);
  
  for (let year = 2020; year <= 2025; year++) {
    await migrateYear(year);
  }
  
  const totalEndTime = new Date();
  const totalDuration = totalEndTime - totalStartTime;
  
  console.log(`\n====================================`);
  console.log(`ALL MIGRATIONS COMPLETED`);
  console.log(`====================================`);
  console.log(`Total End Time: ${totalEndTime.toLocaleString()}`);
  console.log(`Total Duration: ${totalDuration}ms (${(totalDuration / 1000).toFixed(2)} seconds)`);
  console.log(`Duration in minutes: ${(totalDuration / 60000).toFixed(2)} minutes`);
}

run().catch(console.error);
