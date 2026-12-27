"use strict";

const { getMongoDb, closeMongoClient } = require("../app/dao/db/mongo-client");

const COLLECTION_NAME = "hktntstb_loans";
const INDEX_NAME = "hktntstb_loans_user_id_idx";
const TOTAL_DOCS = 10000;
const TARGET_USER_ID = "user-1";
const TARGET_USER_DOCS = 10;

function extractStageSummary(plan) {
  if (!plan) {
    return "UNKNOWN";
  }
  const stages = [];
  let current = plan;
  while (current) {
    if (current.stage) {
      stages.push(current.stage);
    }
    current = current.inputStage || (Array.isArray(current.inputStages) ? current.inputStages[0] : null);
  }
  return stages.join(" -> ");
}

function summarizeExplain(explainResult) {
  const stats = explainResult.executionStats || {};
  const winningPlan =
    (explainResult.queryPlanner && explainResult.queryPlanner.winningPlan) ||
    stats.executionStages ||
    null;

  return {
    stageChain: extractStageSummary(winningPlan),
    executionTimeMillis: stats.executionTimeMillis,
    nReturned: stats.nReturned,
    totalKeysExamined: stats.totalKeysExamined,
    totalDocsExamined: stats.totalDocsExamined,
  };
}

function buildTestDocuments() {
  const docs = [];
  const baseTime = Date.parse("2026-01-01T00:00:00.000Z");

  for (let i = 0; i < TOTAL_DOCS; i += 1) {
    const isTarget = i < TARGET_USER_DOCS;
    docs.push({
      id: `explain-loan-${String(i + 1).padStart(5, "0")}`,
      userId: isTarget ? TARGET_USER_ID : `bench-user-${(i % 500) + 1}`,
      itemId: `item-${(i % 3) + 1}`,
      createdAt: new Date(baseTime + i * 1000).toISOString(),
    });
  }

  return docs;
}

async function runExplainBenchmark() {
  const db = await getMongoDb();
  const collection = db.collection(COLLECTION_NAME);

  // Start from clean state without secondary indexes so BEFORE measurement is a genuine COLLSCAN
  await collection.deleteMany({});
  try {
    await collection.dropIndex(INDEX_NAME);
  } catch (err) {
    if (err.codeName !== "IndexNotFound" && err.codeName !== "NamespaceNotFound") {
      throw err;
    }
  }

  const docs = buildTestDocuments();
  await collection.insertMany(docs, { ordered: false });

  const queryFilter = { userId: TARGET_USER_ID };
  const querySort = { createdAt: -1 };

  const beforeExplain = await collection
    .find(queryFilter, { projection: { _id: 0 } })
    .sort(querySort)
    .explain("executionStats");
  const beforeSummary = summarizeExplain(beforeExplain);

  await collection.createIndex({ userId: 1 }, { name: INDEX_NAME });

  const afterExplain = await collection
    .find(queryFilter, { projection: { _id: 0 } })
    .sort(querySort)
    .explain("executionStats");
  const afterSummary = summarizeExplain(afterExplain);

  console.log(`Inserted ${TOTAL_DOCS} documents into ${db.databaseName}.${COLLECTION_NAME} (${TARGET_USER_DOCS} for ${TARGET_USER_ID}).`);
  console.log("\n=== BEFORE INDEX (COLLSCAN) ===");
  console.log(JSON.stringify(beforeSummary, null, 2));
  console.log(`\n=== AFTER INDEX (${INDEX_NAME} on { userId: 1 }) ===`);
  console.log(JSON.stringify(afterSummary, null, 2));

  return { beforeSummary, afterSummary };
}

if (require.main === module) {
  runExplainBenchmark()
    .catch((err) => {
      console.error("Failed to run MongoDB explain benchmark:", err);
      process.exitCode = 1;
    })
    .finally(() => closeMongoClient());
}

module.exports = {
  runExplainBenchmark,
};
