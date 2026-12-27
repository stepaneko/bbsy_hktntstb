"use strict";

const ERROR_CODES = Object.freeze({
  USER_NOT_FOUND: "USER_NOT_FOUND",
  ITEM_NOT_FOUND: "ITEM_NOT_FOUND",
  ITEM_NOT_AVAILABLE: "ITEM_NOT_AVAILABLE",
  SERVICE_UNAVAILABLE: "SERVICE_UNAVAILABLE",
});

class DomainError extends Error {
  constructor(code, message, params = {}) {
    super(message || code);
    this.name = "DomainError";
    this.code = code;
    this.params = params;
  }
}

module.exports = {
  DomainError,
  ERROR_CODES,
  ...ERROR_CODES,
};
