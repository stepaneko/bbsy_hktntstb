"use strict";

const assert = require("assert");
const { getPgPool, closePgPool } = require("../app/dao/db/pg-pool");
const { getMongoDb, closeMongoClient } = require("../app/dao/db/mongo-client");
const { resetDatabase } = require("./db-reset");

const DEFAULT_BASE_URL =
  "http://127.0.0.1:8080/uu-hktntstb-maing01/11111111111111111111111111111111-22222222222222222222222222222222";

const CONCURRENT_REQUESTS = 5;
const TARGET_USER_ID = "user-1";
const TARGET_ITEM_ID = "item-1";

async function verifyConcurrency() {
  const baseUrl = (process.env.BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, "");

  await resetDatabase();

  const endpoint = `${baseUrl}/loan/create`;
  const requests = Array.from({ length: CONCURRENT_REQUESTS }, () =>
    fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: TARGET_USER_ID, itemId: TARGET_ITEM_ID }),
    }).then(async (res) => ({
      status: res.status,
      body: await res.json().catch(() => null),
    }))
  );

  const responses = await Promise.all(requests);
  const statusCounts = responses.reduce((acc, res) => {
    acc[res.status] = (acc[res.status] || 0) + 1;
    return acc;
  }, {});

  const okCount = statusCounts[200] || 0;
  const conflictCount = statusCounts[409] || 0;

  assert.strictEqual(
    okCount,
    1,
    `Expected exactly 1 HTTP 200 response, got ${okCount}. Status counts: ${JSON.stringify(statusCounts)}`
  );
  assert.strictEqual(
    conflictCount,
    CONCURRENT_REQUESTS - 1,
    `Expected exactly ${CONCURRENT_REQUESTS - 1} HTTP 409 responses, got ${conflictCount}. Status counts: ${JSON.stringify(statusCounts)}`
  );

  const pool = getPgPool();
  const pgResult = await pool.query("SELECT id, total, reserved_count FROM hktntstb_items WHERE id = $1", [
    TARGET_ITEM_ID,
  ]);
  assert.strictEqual(pgResult.rows.length, 1, `Expected item '${TARGET_ITEM_ID}' to exist in PostgreSQL.`);
  assert.strictEqual(
    pgResult.rows[0].reserved_count,
    1,
    `Expected reserved_count = 1 in PostgreSQL, got ${pgResult.rows[0].reserved_count}`
  );

  const db = await getMongoDb();
  const loanCount = await db.collection("hktntstb_loans").countDocuments({ itemId: TARGET_ITEM_ID });
  assert.strictEqual(loanCount, 1, `Expected exactly 1 loan document in MongoDB for '${TARGET_ITEM_ID}', got ${loanCount}`);

  console.log(
    `Concurrency verification passed: ${okCount}x HTTP 200, ${conflictCount}x HTTP 409, PG reserved_count=${pgResult.rows[0].reserved_count}, MongoDB hktntstb_loans count=${loanCount}.`
  );
}

if (require.main === module) {
  verifyConcurrency()
    .catch((err) => {
      console.error("Concurrency verification failed:", err);
      process.exitCode = 1;
    })
    .finally(async () => {
      await Promise.all([closePgPool(), closeMongoClient()]);
    });
}

module.exports = {
  verifyConcurrency,
};
