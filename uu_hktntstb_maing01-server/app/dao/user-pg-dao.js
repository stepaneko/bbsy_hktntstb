"use strict";

const { getPgPool } = require("./db/pg-pool");

function mapUserRow(row) {
  if (!row) {
    return null;
  }
  return {
    id: row.id,
    name: row.name,
  };
}

function createUserPgDao({ getPool = getPgPool } = {}) {
  async function findById(userId) {
    const pool = getPool();
    const { rows } = await pool.query("SELECT id, name FROM hktntstb_users WHERE id = $1", [userId]);
    return mapUserRow(rows[0]);
  }

  async function ping() {
    const pool = getPool();
    await pool.query("SELECT 1");
    return true;
  }

  return {
    findById,
    ping,
  };
}

const defaultUserPgDao = createUserPgDao();

module.exports = {
  ...defaultUserPgDao,
  createUserPgDao,
};
