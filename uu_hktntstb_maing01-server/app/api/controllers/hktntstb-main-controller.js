"use strict";
const HktntstbMainAbl = require("../../abl/hktntstb-main-abl.js");

class HktntstbMainController {
  init(ucEnv) {
    return HktntstbMainAbl.init(ucEnv.getUri(), ucEnv.getDtoIn(), ucEnv.getSession());
  }

  load(ucEnv) {
    return HktntstbMainAbl.load(ucEnv.getUri(), ucEnv.getSession());
  }

  loadBasicData(ucEnv) {
    return HktntstbMainAbl.loadBasicData(ucEnv.getUri(), ucEnv.getSession());
  }
}

module.exports = new HktntstbMainController();
