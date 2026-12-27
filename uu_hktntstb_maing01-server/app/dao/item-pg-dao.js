"use strict";

const { getPgPool } = require("./db/pg-pool");

function mapItemRow(row) {
  if (!row) {
    return null;
  }
  return {
    id: row.id,
    name: row.name,
    total: row.total,
    reservedCount: row.reserved_count,
  };
}

function createItemPgDao({ getPool = getPgPool } = {}) {
  async function list() {
    const pool = getPool();
    const { rows } = await pool.query(
      "SELECT id, name, total, reserved_count FROM hktntstb_items ORDER BY id ASC"
    );
    return rows.map(mapItemRow);
  }

  async function findById(itemId) {
    const pool = getPool();
    const { rows } = await pool.query(
      "SELECT id, name, total, reserved_count FROM hktntstb_items WHERE id = $1",
      [itemId]
    );
    return mapItemRow(rows[0]);
  }

  async function reserveUnit(itemId) {
    const pool = getPool();
    const { rows } = await pool.query(
      `UPDATE hktntstb_items
       SET reserved_count = reserved_count + 1
       WHERE id = $1 AND reserved_count < total
       RETURNING id, name, total, reserved_count`,
      [itemId]
    );
    return mapItemRow(rows[0]);
  }

  async function releaseUnit(itemId) {
    const pool = getPool();
    const { rows } = await pool.query(
      `UPDATE hktntstb_items
       SET reserved_count = GREATEST(reserved_count - 1, 0)
       WHERE id = $1
       RETURNING id, name, total, reserved_count`,
      [itemId]
    );
    return mapItemRow(rows[0]);
  }

  return {
    list,
    findById,
    reserveUnit,
    releaseUnit,
  };
}

const defaultItemPgDao = createItemPgDao();

module.exports = {
  ...defaultItemPgDao,
  createItemPgDao,
};
