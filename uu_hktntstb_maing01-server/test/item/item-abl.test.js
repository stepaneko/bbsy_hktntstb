"use strict";

const { createItemAbl } = require("../../app/abl/item-abl");

describe("item-abl", () => {
  test("list computes available as total minus reservedCount and clamps negative values to 0", async () => {
    const itemPgDao = {
      list: jest.fn().mockResolvedValue([
        { id: "item-1", name: "Laptop", total: 5, reservedCount: 2 },
        { id: "item-2", name: "Projector", total: 3, reservedCount: 3 },
        { id: "item-3", name: "Adapter", total: 2, reservedCount: 4 },
      ]),
    };

    const itemAbl = createItemAbl({ itemPgDao });
    const result = await itemAbl.list();

    expect(itemPgDao.list).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      itemList: [
        { id: "item-1", name: "Laptop", total: 5, reservedCount: 2, available: 3 },
        { id: "item-2", name: "Projector", total: 3, reservedCount: 3, available: 0 },
        { id: "item-3", name: "Adapter", total: 2, reservedCount: 4, available: 0 },
      ],
    });
  });

  test("list returns empty itemList when DAO returns no items", async () => {
    const itemPgDao = {
      list: jest.fn().mockResolvedValue([]),
    };

    const itemAbl = createItemAbl({ itemPgDao });
    const result = await itemAbl.list();

    expect(itemPgDao.list).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ itemList: [] });
  });
});
