"use strict";

const { DomainError, ERROR_CODES } = require("./domain-error");

function createHealthAbl({
  userPgDao,
  loanMongoDao,
  now = () => new Date().toISOString(),
} = {}) {
  const getUserPgDao = () => userPgDao || require("../dao/user-pg-dao");
  const getLoanMongoDao = () => loanMongoDao || require("../dao/loan-mongo-dao");

  async function check() {
    // HDS 1: Check PostgreSQL and MongoDB connectivity in parallel
    const [pgResult, mongoResult] = await Promise.allSettled([
      getUserPgDao().ping(),
      getLoanMongoDao().ping(),
    ]);

    const timestamp = now();
    const pgOk = pgResult.status === "fulfilled" && pgResult.value !== false;
    const mongoOk = mongoResult.status === "fulfilled" && mongoResult.value !== false;

    // A1: One or both databases are unavailable
    if (!pgOk || !mongoOk) {
      const failedServices = [];
      const details = {};

      if (!pgOk) {
        failedServices.push("postgres");
        details.postgres = pgResult.status === "rejected" ? pgResult.reason?.message || "Ping failed" : "Ping returned false";
      }
      if (!mongoOk) {
        failedServices.push("mongodb");
        details.mongodb = mongoResult.status === "rejected" ? mongoResult.reason?.message || "Ping failed" : "Ping returned false";
      }

      throw new DomainError(
        ERROR_CODES.SERVICE_UNAVAILABLE,
        `Health check failed for: ${failedServices.join(", ")}.`,
        {
          postgres: pgOk ? "ok" : "error",
          mongodb: mongoOk ? "ok" : "error",
          failedServices,
          details,
          timestamp,
        }
      );
    }

    // HDS 2: Both databases are healthy
    return {
      status: "ok",
      postgres: "ok",
      mongodb: "ok",
      timestamp,
    };
  }

  return {
    check,
  };
}

module.exports = {
  createHealthAbl,
};
