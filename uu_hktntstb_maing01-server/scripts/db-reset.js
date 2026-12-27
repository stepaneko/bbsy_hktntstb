"use strict";

const { getPgPool, closePgPool } = require("../app/dao/db/pg-pool");
const { getMongoDb, closeMongoClient } = require("../app/dao/db/mongo-client");
const { seedDatabase } = require("./db-seed");

async function resetDatabase() {
  const db = await getMongoDb();
  const deleteResult = await db.collection("hktntstb_loans").deleteMany({});

  await seedDatabase();

  const pool = getPgPool();
  await pool.query("UPDATE hktntstb_items SET reserved_count = 0");

  console.log(`Reset complete: deleted ${deleteResult.deletedCount} loan(s) from hktntstb_loans and reset reserved_count = 0.`);
}

if (require.main === module) {
  resetDatabase()
    .catch((err) => {
      console.error("Failed to reset database:", err);
      process.exitCode = 1;
    })
    .finally(async () => {
      await Promise.all([closePgPool(), closeMongoClient()]);
    });
}

module.exports = {
  resetDatabase,
};
