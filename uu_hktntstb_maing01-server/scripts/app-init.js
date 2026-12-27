"use strict";

const fs = require("fs");
const path = require("path");
const { MongoClient } = require("mongodb");

const DEFAULT_AWID = "22222222222222222222222222222222";

async function initAppWorkspace() {
  const devConfigPath = path.resolve(__dirname, "../env/development.json");
  const devConfig = JSON.parse(fs.readFileSync(devConfigPath, "utf8"));

  const primaryUri = devConfig.uuSubAppDataStoreMap && devConfig.uuSubAppDataStoreMap.primary;
  const asid = devConfig.asid;
  const awid = (devConfig.sysUuAppWorkspace && devConfig.sysUuAppWorkspace.awid) || DEFAULT_AWID;
  const licenseOwners = devConfig.asid_license_owner_list || ["4728-3174-6950-0000"];

  if (!primaryUri) {
    throw new Error("uuSubAppDataStoreMap.primary is not configured in env/development.json");
  }
  if (!asid) {
    throw new Error("asid is not configured in env/development.json");
  }

  const client = new MongoClient(primaryUri);
  await client.connect();

  try {
    const db = client.db();
    const now = new Date();

    await db.collection("sysUuSubAppInstance").updateOne(
      { asid },
      {
        $set: {
          asid,
          sysState: "active",
          asidLicenseOwnerList: licenseOwners,
          "sys.mts": now,
        },
        $setOnInsert: {
          "sys.cts": now,
          "sys.rev": 0,
        },
      },
      { upsert: true }
    );

    await db.collection("sysUuAppWorkspace").updateOne(
      { awid },
      {
        $set: {
          awid,
          asid,
          sysState: "active",
          awidLicenseOwnerList: licenseOwners,
          "sys.mts": now,
        },
        $setOnInsert: {
          "sys.cts": now,
          "sys.rev": 0,
        },
      },
      { upsert: true }
    );

    console.log(`Initialized uuAppServer workspace in DB '${db.databaseName}' (asid=${asid}, awid=${awid}, sysState=active).`);
  } finally {
    await client.close();
  }
}

if (require.main === module) {
  initAppWorkspace().catch((err) => {
    console.error("Failed to initialize uuAppServer workspace:", err);
    process.exitCode = 1;
  });
}

module.exports = {
  initAppWorkspace,
};
