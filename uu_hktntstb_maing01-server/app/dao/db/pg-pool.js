"use strict";

const path = require("path");
const dotenv = require("dotenv");
const { Pool } = require("pg");

dotenv.config({ path: path.resolve(__dirname, "../../../.env") });

let pool = null;

function getPgPool() {
  if (!pool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL environment variable is not set.");
    }
    pool = new Pool({ connectionString });
  }
  return pool;
}

async function closePgPool() {
  if (pool) {
    const currentPool = pool;
    pool = null;
    await currentPool.end();
  }
}

module.exports = {
  getPgPool,
  closePgPool,
};
