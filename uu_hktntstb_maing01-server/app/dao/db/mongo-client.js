"use strict";

const path = require("path");
const dotenv = require("dotenv");
const { MongoClient } = require("mongodb");

dotenv.config({ path: path.resolve(__dirname, "../../../.env") });

const DEFAULT_DB_NAME = "workshop";

let clientPromise = null;
let connectedClient = null;

async function getMongoClient() {
  if (!clientPromise) {
    const uri = process.env.MONGODB_URI;
    if (!uri) {
      throw new Error("MONGODB_URI environment variable is not set.");
    }
    const client = new MongoClient(uri);
    clientPromise = client
      .connect()
      .then((conn) => {
        connectedClient = conn;
        return conn;
      })
      .catch((err) => {
        clientPromise = null;
        connectedClient = null;
        throw err;
      });
  }
  return clientPromise;
}

async function getMongoDb(dbName = DEFAULT_DB_NAME) {
  const client = await getMongoClient();
  return client.db(dbName);
}

async function closeMongoClient() {
  if (connectedClient) {
    const client = connectedClient;
    connectedClient = null;
    clientPromise = null;
    await client.close();
  } else if (clientPromise) {
    const client = await clientPromise;
    connectedClient = null;
    clientPromise = null;
    await client.close();
  }
}

module.exports = {
  getMongoClient,
  getMongoDb,
  closeMongoClient,
};
