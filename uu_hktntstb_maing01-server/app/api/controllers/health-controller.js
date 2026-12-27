"use strict";

const { createHealthAbl } = require("../../abl/health-abl");
const { DomainError, ERROR_CODES } = require("../../abl/domain-error");
const Errors = require("../errors/loan-error");

function createHealthController({ healthAbl = createHealthAbl() } = {}) {
  async function health() {
    try {
      const result = await healthAbl.check();
      return {
        ...result,
        uuAppErrorMap: {},
      };
    } catch (err) {
      if (err instanceof DomainError && err.code === ERROR_CODES.SERVICE_UNAVAILABLE) {
        throw new Errors.Health.ServiceUnavailable({}, err.params, err);
      }
      throw err;
    }
  }

  return {
    health,
  };
}

const defaultHealthController = createHealthController();

module.exports = {
  ...defaultHealthController,
  createHealthController,
};
