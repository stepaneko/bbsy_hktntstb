"use strict";

const HktntstbMainUseCaseError = require("./hktntstb-main-use-case-error.js");

const ERROR_PREFIX = HktntstbMainUseCaseError.ERROR_PREFIX;

const Create = {
  UC_CODE: `${ERROR_PREFIX}loan/create/`,

  InvalidDtoIn: class extends HktntstbMainUseCaseError {
    constructor() {
      super(...arguments);
      this.status = 400;
      this.code = `${Create.UC_CODE}invalidDtoIn`;
      this.message = "DtoIn is not valid.";
    }
  },

  UserNotFound: class extends HktntstbMainUseCaseError {
    constructor() {
      super(...arguments);
      this.status = 404;
      this.code = `${Create.UC_CODE}userNotFound`;
      this.message = "User was not found.";
    }
  },

  ItemNotFound: class extends HktntstbMainUseCaseError {
    constructor() {
      super(...arguments);
      this.status = 404;
      this.code = `${Create.UC_CODE}itemNotFound`;
      this.message = "Item was not found.";
    }
  },

  ItemNotAvailable: class extends HktntstbMainUseCaseError {
    constructor() {
      super(...arguments);
      this.status = 409;
      this.code = `${Create.UC_CODE}itemNotAvailable`;
      this.message = "Item is not available for loan.";
    }
  },

  ServiceUnavailable: class extends HktntstbMainUseCaseError {
    constructor() {
      super(...arguments);
      this.status = 503;
      this.code = `${Create.UC_CODE}serviceUnavailable`;
      this.message = "Required service is unavailable.";
    }
  },
};

const ListByUser = {
  UC_CODE: `${ERROR_PREFIX}loan/listByUser/`,

  InvalidDtoIn: class extends HktntstbMainUseCaseError {
    constructor() {
      super(...arguments);
      this.status = 400;
      this.code = `${ListByUser.UC_CODE}invalidDtoIn`;
      this.message = "DtoIn is not valid.";
    }
  },

  UserNotFound: class extends HktntstbMainUseCaseError {
    constructor() {
      super(...arguments);
      this.status = 404;
      this.code = `${ListByUser.UC_CODE}userNotFound`;
      this.message = "User was not found.";
    }
  },

  ServiceUnavailable: class extends HktntstbMainUseCaseError {
    constructor() {
      super(...arguments);
      this.status = 503;
      this.code = `${ListByUser.UC_CODE}serviceUnavailable`;
      this.message = "Required service is unavailable.";
    }
  },
};

const Health = {
  UC_CODE: `${ERROR_PREFIX}health/`,

  ServiceUnavailable: class extends HktntstbMainUseCaseError {
    constructor() {
      super(...arguments);
      this.status = 503;
      this.code = `${Health.UC_CODE}serviceUnavailable`;
      this.message = "Required service is unavailable.";
    }
  },
};

class InvalidDtoIn extends HktntstbMainUseCaseError {
  constructor() {
    super(...arguments);
    this.status = 400;
    this.code = `${ERROR_PREFIX}invalidDtoIn`;
    this.message = "DtoIn is not valid.";
  }
}

class UserNotFound extends HktntstbMainUseCaseError {
  constructor() {
    super(...arguments);
    this.status = 404;
    this.code = `${ERROR_PREFIX}userNotFound`;
    this.message = "User was not found.";
  }
}

class ItemNotFound extends HktntstbMainUseCaseError {
  constructor() {
    super(...arguments);
    this.status = 404;
    this.code = `${ERROR_PREFIX}itemNotFound`;
    this.message = "Item was not found.";
  }
}

class ItemNotAvailable extends HktntstbMainUseCaseError {
  constructor() {
    super(...arguments);
    this.status = 409;
    this.code = `${ERROR_PREFIX}itemNotAvailable`;
    this.message = "Item is not available for loan.";
  }
}

class ServiceUnavailable extends HktntstbMainUseCaseError {
  constructor() {
    super(...arguments);
    this.status = 503;
    this.code = `${ERROR_PREFIX}serviceUnavailable`;
    this.message = "Required service is unavailable.";
  }
}

module.exports = {
  Create,
  ListByUser,
  Health,
  InvalidDtoIn,
  UserNotFound,
  ItemNotFound,
  ItemNotAvailable,
  ServiceUnavailable,
};
