# Výkonnostní analýza MongoDB (`explain("executionStats")`)

Analýza byla provedena nad skutečnou aplikační kolekcí `workshop.hktntstb_loans` v běžící Docker instanci MongoDB 7 pomocí reprodukovatelného skriptu `npm --prefix uu_hktntstb_maing01-server run db:seed:explain` ([db-seed-explain.js](../uu_hktntstb_maing01-server/scripts/db-seed-explain.js)).

## Testovací scénář

- **Databáze a kolekce:** `workshop.hktntstb_loans`
- **Objem dat:** `10 000` dokumentů (`10` záznamů pro `user-1`, `9 990` syntetických záznamů pro `bench-user-1` až `bench-user-500`)
- **Měřený aplikační dotaz** (odpovídá metodě `listByUserId` v `app/dao/loan-mongo-dao.js`):
  ```js
  db.hktntstb_loans
    .find({ userId: "user-1" }, { projection: { _id: 0 } })
    .sort({ createdAt: -1 })
    .explain("executionStats")
  ```
- **Vytvořený index:** `{ userId: 1 }` s názvem `hktntstb_loans_user_id_idx`

## Naměřené hodnoty

| Metrika | Před indexem (`COLLSCAN`) | Po indexu (`IXSCAN` + `FETCH`) | Změna |
| --- | --- | --- | --- |
| Plán provádění (`stageChain`) | `SORT -> PROJECTION_SIMPLE -> COLLSCAN` | `SORT -> PROJECTION_SIMPLE -> FETCH -> IXSCAN` | Přechod ze skenu celé kolekce na indexové vyhledání |
| `executionTimeMillis` | `5 ms` | `0 ms` (< 1 ms) | Výrazné zrychlení dotazu |
| `nReturned` | `10` | `10` | Shodný výsledek |
| `totalKeysExamined` | `0` | `10` | Prohledáno jen 10 klíčů v B-tree indexu |
| `totalDocsExamined` | `10 000` | `10` | **1000× méně** načtených dokumentů |

### Surový výstup skriptu `db:seed:explain`

```json
// === BEFORE INDEX (COLLSCAN) ===
{
  "stageChain": "SORT -> PROJECTION_SIMPLE -> COLLSCAN",
  "executionTimeMillis": 5,
  "nReturned": 10,
  "totalKeysExamined": 0,
  "totalDocsExamined": 10000
}

// === AFTER INDEX (hktntstb_loans_user_id_idx on { userId: 1 }) ===
{
  "stageChain": "SORT -> PROJECTION_SIMPLE -> FETCH -> IXSCAN",
  "executionTimeMillis": 0,
  "nReturned": 10,
  "totalKeysExamined": 10,
  "totalDocsExamined": 10
}
```

## Interpretace výsledků

1. **`COLLSCAN` vs. `IXSCAN` + `FETCH`:**
   - **Před indexem** muselo MongoDB projít všech `10 000` dokumentů v kolekci (`COLLSCAN`), vyfiltrovat `10` vyhovujících záznamů pro `user-1` a seřadit je v paměti (`SORT`). Časová složitost roste lineárně s velikostí kolekce (`O(N)`).
   - **Po vytvoření indexu `{ userId: 1 }`** MongoDB vyhledalo přesně `10` odpovídajících záznamů v B-tree indexu (`IXSCAN`, `totalKeysExamined: 10`), dotáhlo pouze těchto `10` dokumentů z kolekce (`FETCH`, `totalDocsExamined: 10`) a seřadilo jen malou podmnožinu `10` záznamů. Poměr `totalDocsExamined / nReturned` klesl z `1000 : 1` na optimální `1 : 1`.
   - Poznámka k řazení: protože index je pouze na `{ userId: 1 }`, zůstává ve výsledném plánu in-memory fáze `SORT` nad `10` vrácenými dokumenty. Pokud by jednotliví uživatelé měli tisíce výpůjček, dalším krokem by byl složený index `{ userId: 1, createdAt: -1 }`, který odstraní i fázi `SORT`.

2. **Dopad indexu na zápisy, RAM a disk (trade-off):**
   - **Zápisy (`insertOne` / `update` / `delete`):** Každý nový záznam výpůjčky musí kromě uložení dokumentu aktualizovat také B-tree strukturu indexu `hktntstb_loans_user_id_idx`, což mírně zvyšuje režii zápisu a uzamykání/žurnálování.
   - **RAM (WiredTiger cache) a disk:** Index zabírá dodatečný prostor na disku a pro optimální výkon by se měl udržovat v pracovní sadě (working set) v paměti RAM. Proto má smysl vytvářet pouze indexy podložené reálnými aplikačními dotazy (zde `loan/listByUser`), nikoli preventivně na všechny sloupce.

## Obnovení čistého stavu pro demo

Po provedení benchmarku je nutné smazat 10 000 testovacích záznamů a obnovit výchozí demo data pomocí:

```bash
npm --prefix uu_hktntstb_maing01-server run db:reset
```
