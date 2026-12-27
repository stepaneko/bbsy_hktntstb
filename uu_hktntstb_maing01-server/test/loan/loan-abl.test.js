"use strict";

const { createLoanAbl } = require("../../app/abl/loan-abl");
const { DomainError, ERROR_CODES } = require("../../app/abl/domain-error");

function createMocks() {
  return {
    userPgDao: {
      findById: jest.fn(),
      ping: jest.fn(),
    },
    itemPgDao: {
      list: jest.fn(),
      findById: jest.fn(),
      reserveUnit: jest.fn(),
      releaseUnit: jest.fn(),
    },
    loanMongoDao: {
      create: jest.fn(),
      listByUserId: jest.fn(),
      ping: jest.fn(),
    },
    idGenerator: jest.fn(() => "loan-generated-id-1"),
    now: jest.fn(() => "2026-12-27T12:00:00.000Z"),
  };
}

describe("loan-abl", () => {
  describe("create", () => {
    test("happy path: reserves unit in PG and creates loan in MongoDB with server-generated id and timestamp", async () => {
      const mocks = createMocks();
      mocks.userPgDao.findById.mockResolvedValue({ id: "user-1", name: "Alice" });
      mocks.itemPgDao.findById.mockResolvedValue({ id: "item-1", name: "Laptop", total: 2, reservedCount: 0 });
      mocks.itemPgDao.reserveUnit.mockResolvedValue({ id: "item-1", name: "Laptop", total: 2, reservedCount: 1 });
      const createdLoan = {
        id: "loan-generated-id-1",
        userId: "user-1",
        itemId: "item-1",
        createdAt: "2026-12-27T12:00:00.000Z",
      };
      mocks.loanMongoDao.create.mockResolvedValue(createdLoan);

      const loanAbl = createLoanAbl(mocks);
      const result = await loanAbl.create({ userId: "user-1", itemId: "item-1" });

      expect(mocks.userPgDao.findById).toHaveBeenCalledWith("user-1");
      expect(mocks.itemPgDao.findById).toHaveBeenCalledWith("item-1");
      expect(mocks.itemPgDao.reserveUnit).toHaveBeenCalledWith("item-1");
      expect(mocks.idGenerator).toHaveBeenCalledTimes(1);
      expect(mocks.now).toHaveBeenCalledTimes(1);
      expect(mocks.loanMongoDao.create).toHaveBeenCalledWith(createdLoan);
      expect(mocks.itemPgDao.releaseUnit).not.toHaveBeenCalled();
      expect(result).toEqual(createdLoan);
    });

    test("throws USER_NOT_FOUND when user does not exist and does not call reserveUnit or mongo.create", async () => {
      const mocks = createMocks();
      mocks.userPgDao.findById.mockResolvedValue(null);

      const loanAbl = createLoanAbl(mocks);

      await expect(loanAbl.create({ userId: "missing-user", itemId: "item-1" })).rejects.toMatchObject({
        name: "DomainError",
        code: ERROR_CODES.USER_NOT_FOUND,
        params: { userId: "missing-user" },
      });

      expect(mocks.itemPgDao.findById).not.toHaveBeenCalled();
      expect(mocks.itemPgDao.reserveUnit).not.toHaveBeenCalled();
      expect(mocks.loanMongoDao.create).not.toHaveBeenCalled();
    });

    test("throws ITEM_NOT_FOUND when item does not exist and does not call reserveUnit or mongo.create", async () => {
      const mocks = createMocks();
      mocks.userPgDao.findById.mockResolvedValue({ id: "user-1", name: "Alice" });
      mocks.itemPgDao.findById.mockResolvedValue(null);

      const loanAbl = createLoanAbl(mocks);

      await expect(loanAbl.create({ userId: "user-1", itemId: "missing-item" })).rejects.toMatchObject({
        name: "DomainError",
        code: ERROR_CODES.ITEM_NOT_FOUND,
        params: { itemId: "missing-item" },
      });

      expect(mocks.itemPgDao.reserveUnit).not.toHaveBeenCalled();
      expect(mocks.loanMongoDao.create).not.toHaveBeenCalled();
    });

    test("throws ITEM_NOT_AVAILABLE when reserveUnit returns null and does not call mongo.create", async () => {
      const mocks = createMocks();
      mocks.userPgDao.findById.mockResolvedValue({ id: "user-1", name: "Alice" });
      mocks.itemPgDao.findById.mockResolvedValue({ id: "item-1", name: "Laptop", total: 1, reservedCount: 1 });
      mocks.itemPgDao.reserveUnit.mockResolvedValue(null);

      const loanAbl = createLoanAbl(mocks);

      await expect(loanAbl.create({ userId: "user-1", itemId: "item-1" })).rejects.toMatchObject({
        name: "DomainError",
        code: ERROR_CODES.ITEM_NOT_AVAILABLE,
        params: { itemId: "item-1" },
      });

      expect(mocks.loanMongoDao.create).not.toHaveBeenCalled();
      expect(mocks.itemPgDao.releaseUnit).not.toHaveBeenCalled();
    });

    test("Saga compensation: releases reserved unit in PG and rethrows original error when mongo.create fails", async () => {
      const mocks = createMocks();
      mocks.userPgDao.findById.mockResolvedValue({ id: "user-1", name: "Alice" });
      mocks.itemPgDao.findById.mockResolvedValue({ id: "item-1", name: "Laptop", total: 2, reservedCount: 0 });
      mocks.itemPgDao.reserveUnit.mockResolvedValue({ id: "item-1", name: "Laptop", total: 2, reservedCount: 1 });
      mocks.itemPgDao.releaseUnit.mockResolvedValue({ id: "item-1", name: "Laptop", total: 2, reservedCount: 0 });
      const mongoError = new Error("MongoDB write failed");
      mocks.loanMongoDao.create.mockRejectedValue(mongoError);

      const loanAbl = createLoanAbl(mocks);

      await expect(loanAbl.create({ userId: "user-1", itemId: "item-1" })).rejects.toThrow(mongoError);

      expect(mocks.itemPgDao.reserveUnit).toHaveBeenCalledWith("item-1");
      expect(mocks.loanMongoDao.create).toHaveBeenCalledTimes(1);
      expect(mocks.itemPgDao.releaseUnit).toHaveBeenCalledTimes(1);
      expect(mocks.itemPgDao.releaseUnit).toHaveBeenCalledWith("item-1");
    });
  });

  describe("listByUser", () => {
    test("happy path: verifies user and returns user loans from MongoDB", async () => {
      const mocks = createMocks();
      mocks.userPgDao.findById.mockResolvedValue({ id: "user-1", name: "Alice" });
      const loans = [
        { id: "loan-1", userId: "user-1", itemId: "item-1", createdAt: "2026-12-27T11:00:00.000Z" },
      ];
      mocks.loanMongoDao.listByUserId.mockResolvedValue(loans);

      const loanAbl = createLoanAbl(mocks);
      const result = await loanAbl.listByUser({ userId: "user-1" });

      expect(mocks.userPgDao.findById).toHaveBeenCalledWith("user-1");
      expect(mocks.loanMongoDao.listByUserId).toHaveBeenCalledWith("user-1");
      expect(result).toEqual({ itemList: loans });
    });

    test("throws USER_NOT_FOUND when user does not exist", async () => {
      const mocks = createMocks();
      mocks.userPgDao.findById.mockResolvedValue(null);

      const loanAbl = createLoanAbl(mocks);

      const promise = loanAbl.listByUser({ userId: "unknown-user" });
      await expect(promise).rejects.toBeInstanceOf(DomainError);
      await expect(promise).rejects.toMatchObject({
        code: ERROR_CODES.USER_NOT_FOUND,
        params: { userId: "unknown-user" },
      });

      expect(mocks.loanMongoDao.listByUserId).not.toHaveBeenCalled();
    });
  });
});
