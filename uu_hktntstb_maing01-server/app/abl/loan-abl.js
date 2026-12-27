"use strict";

const { randomUUID } = require("crypto");
const { DomainError, ERROR_CODES } = require("./domain-error");

function createLoanAbl({
  userPgDao,
  itemPgDao,
  loanMongoDao,
  idGenerator = () => randomUUID(),
  now = () => new Date().toISOString(),
} = {}) {
  const getUserPgDao = () => userPgDao || require("../dao/user-pg-dao");
  const getItemPgDao = () => itemPgDao || require("../dao/item-pg-dao");
  const getLoanMongoDao = () => loanMongoDao || require("../dao/loan-mongo-dao");

  async function create({ userId, itemId }) {
    // HDS 1: Verify user exists in PostgreSQL
    const user = await getUserPgDao().findById(userId);
    if (!user) {
      // A1: User not found
      throw new DomainError(ERROR_CODES.USER_NOT_FOUND, `User '${userId}' was not found.`, { userId });
    }

    // HDS 2: Verify item exists in PostgreSQL
    const itemDao = getItemPgDao();
    const item = await itemDao.findById(itemId);
    if (!item) {
      // A2: Item not found
      throw new DomainError(ERROR_CODES.ITEM_NOT_FOUND, `Item '${itemId}' was not found.`, { itemId });
    }

    // HDS 3: Atomically reserve one unit of the item in PostgreSQL
    const reservedItem = await itemDao.reserveUnit(itemId);
    if (!reservedItem) {
      // A3: No available unit to reserve
      throw new DomainError(ERROR_CODES.ITEM_NOT_AVAILABLE, `Item '${itemId}' is not available.`, { itemId });
    }

    // HDS 4: Persist loan record in MongoDB
    try {
      const loan = await getLoanMongoDao().create({
        id: idGenerator(),
        userId,
        itemId,
        createdAt: now(),
      });
      return loan;
    } catch (err) {
      // A4: Saga compensation — release reserved unit in PostgreSQL on MongoDB failure
      try {
        await itemDao.releaseUnit(itemId);
      } catch {
        // Preserve original MongoDB error if compensation also fails
      }
      throw err;
    }
  }

  async function listByUser({ userId }) {
    // HDS 1: Verify user exists in PostgreSQL
    const user = await getUserPgDao().findById(userId);
    if (!user) {
      // A1: User not found
      throw new DomainError(ERROR_CODES.USER_NOT_FOUND, `User '${userId}' was not found.`, { userId });
    }

    // HDS 2: Load user's loans from MongoDB
    const itemList = await getLoanMongoDao().listByUserId(userId);
    return { itemList };
  }

  return {
    create,
    listByUser,
  };
}

module.exports = {
  createLoanAbl,
};
