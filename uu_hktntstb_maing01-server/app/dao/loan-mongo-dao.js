"use strict";

const { getMongoDb } = require("./db/mongo-client");

const COLLECTION_NAME = "hktntstb_loans";

function mapLoanDoc(doc) {
  return {
    id: doc.id,
    userId: doc.userId,
    itemId: doc.itemId,
    createdAt: doc.createdAt,
  };
}

function createLoanMongoDao({ getDb = getMongoDb } = {}) {
  async function create({ id, userId, itemId, createdAt }) {
    const db = await getDb();
    const document = { id, userId, itemId, createdAt };
    await db.collection(COLLECTION_NAME).insertOne({ ...document });
    return document;
  }

  async function listByUserId(userId) {
    const db = await getDb();
    const docs = await db
      .collection(COLLECTION_NAME)
      .find({ userId }, { projection: { _id: 0 } })
      .sort({ createdAt: -1 })
      .toArray();
    return docs.map(mapLoanDoc);
  }

  async function ping() {
    const db = await getDb();
    await db.command({ ping: 1 });
    return true;
  }

  return {
    create,
    listByUserId,
    ping,
  };
}

const defaultLoanMongoDao = createLoanMongoDao();

module.exports = {
  ...defaultLoanMongoDao,
  createLoanMongoDao,
};
