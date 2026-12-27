"use strict";

const { createItemAbl } = require("../../abl/item-abl");

function createItemController({ itemAbl = createItemAbl() } = {}) {
  async function list() {
    const result = await itemAbl.list();
    return {
      ...result,
      uuAppErrorMap: {},
    };
  }

  return {
    list,
  };
}

const defaultItemController = createItemController();

module.exports = {
  ...defaultItemController,
  createItemController,
};
