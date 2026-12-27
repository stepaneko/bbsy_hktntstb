"use strict";

function createItemAbl({ itemPgDao } = {}) {
  const getItemPgDao = () => itemPgDao || require("../dao/item-pg-dao");

  async function list() {
    // HDS 1: Load items from PostgreSQL
    const items = await getItemPgDao().list();

    // HDS 2: Compute available count for each item
    const itemList = items.map((item) => ({
      ...item,
      available: Math.max(0, item.total - item.reservedCount),
    }));

    return { itemList };
  }

  return {
    list,
  };
}

module.exports = {
  createItemAbl,
};
