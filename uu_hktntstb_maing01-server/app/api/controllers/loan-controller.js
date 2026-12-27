"use strict";

const { Validator } = require("uu_appg01_server").Validation;
const { ValidationHelper } = require("uu_appg01_server").AppServer;
const { createLoanAbl } = require("../../abl/loan-abl");
const { DomainError, ERROR_CODES } = require("../../abl/domain-error");
const Errors = require("../errors/loan-error");

let cachedValidator = null;

function getDefaultValidator() {
  if (!cachedValidator) {
    cachedValidator = Validator.load();
  }
  return cachedValidator;
}

function createLoanController({ loanAbl = createLoanAbl(), getValidator = getDefaultValidator } = {}) {
  async function create(ucEnv) {
    const dtoIn = ucEnv.getDtoIn() || {};
    const validationResult = getValidator().validate("loanCreateDtoInType", dtoIn);
    const uuAppErrorMap = ValidationHelper.processValidationResult(
      dtoIn,
      validationResult,
      `${Errors.Create.UC_CODE}unsupportedKeys`,
      Errors.Create.InvalidDtoIn
    );

    try {
      const result = await loanAbl.create(dtoIn);
      return {
        ...result,
        uuAppErrorMap,
      };
    } catch (err) {
      if (err instanceof DomainError) {
        if (err.code === ERROR_CODES.USER_NOT_FOUND) {
          throw new Errors.Create.UserNotFound({ uuAppErrorMap }, err.params, err);
        }
        if (err.code === ERROR_CODES.ITEM_NOT_FOUND) {
          throw new Errors.Create.ItemNotFound({ uuAppErrorMap }, err.params, err);
        }
        if (err.code === ERROR_CODES.ITEM_NOT_AVAILABLE) {
          throw new Errors.Create.ItemNotAvailable({ uuAppErrorMap }, err.params, err);
        }
        if (err.code === ERROR_CODES.SERVICE_UNAVAILABLE) {
          throw new Errors.Create.ServiceUnavailable({ uuAppErrorMap }, err.params, err);
        }
      }
      throw err;
    }
  }

  async function listByUser(ucEnv) {
    const dtoIn = ucEnv.getDtoIn() || {};
    const validationResult = getValidator().validate("loanListByUserDtoInType", dtoIn);
    const uuAppErrorMap = ValidationHelper.processValidationResult(
      dtoIn,
      validationResult,
      `${Errors.ListByUser.UC_CODE}unsupportedKeys`,
      Errors.ListByUser.InvalidDtoIn
    );

    try {
      const result = await loanAbl.listByUser(dtoIn);
      return {
        ...result,
        uuAppErrorMap,
      };
    } catch (err) {
      if (err instanceof DomainError) {
        if (err.code === ERROR_CODES.USER_NOT_FOUND) {
          throw new Errors.ListByUser.UserNotFound({ uuAppErrorMap }, err.params, err);
        }
        if (err.code === ERROR_CODES.SERVICE_UNAVAILABLE) {
          throw new Errors.ListByUser.ServiceUnavailable({ uuAppErrorMap }, err.params, err);
        }
      }
      throw err;
    }
  }

  return {
    create,
    listByUser,
  };
}

const defaultLoanController = createLoanController();

module.exports = {
  ...defaultLoanController,
  createLoanController,
};
