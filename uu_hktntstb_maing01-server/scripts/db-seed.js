"use strict";

const { getPgPool, closePgPool } = require("../app/dao/db/pg-pool");

const SEED_USERS = [
  { id: "user-1", name: "Alice Novak" },
  { id: "user-2", name: "Bob Svoboda" },
];

const SEED_ITEMS = [
  { id: "item-1", name: "HDMI Adapter", total: 1 },
  { id: "item-2", name: "USB-C Dock", total: 3 },
  { id: "item-3", name: "Mechanical Keyboard", total: 2 },
];

async function seedDatabase() {
  const pool = getPgPool();

  await pool.query(`
    CREATE TABLE IF NOT EXISTS hktntstb_users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 120)
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS hktntstb_items (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
      total INTEGER NOT NULL CHECK (total > 0),
      reserved_count INTEGER NOT NULL DEFAULT 0 CHECK (reserved_count >= 0 AND reserved_count <= total)
    )
  `);

  for (const user of SEED_USERS) {
    await pool.query(
      "INSERT INTO hktntstb_users (id, name) VALUES ($1, $2) ON CONFLICT (id) DO NOTHING",
      [user.id, user.name]
    );
  }

  for (const item of SEED_ITEMS) {
    await pool.query(
      "INSERT INTO hktntstb_items (id, name, total) VALUES ($1, $2, $3) ON CONFLICT (id) DO NOTHING",
      [item.id, item.name, item.total]
    );
  }

  console.log(`Seeded PostgreSQL tables hktntstb_users (${SEED_USERS.length}) and hktntstb_items (${SEED_ITEMS.length}).`);
}

if (require.main === module) {
  seedDatabase()
    .catch((err) => {
      console.error("Failed to seed database:", err);
      process.exitCode = 1;
    })
    .finally(() => closePgPool());
}

module.exports = {
  seedDatabase,
};
