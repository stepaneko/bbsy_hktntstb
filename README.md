# `uu_hktntstb_maing01` — Hybridní evidence výpůjček (PostgreSQL + MongoDB)

Backendová aplikace postavená nad **uuAppServer v6 (Node.js)** kombinující relační databázi **PostgreSQL** (uživatelé, katalog položek, atomická rezervace kusů) a dokumentovou databázi **MongoDB** (záznamy výpůjček přes oficiální driver `mongodb`).

---

## Architektura

Aplikace dodržuje striktní rozdělení do tří vrstev (**Varianta A**):

1. **Controller (`app/api/controllers/`)**:
   - Přijímá `ucEnv`, validuje vstupní `dtoIn` přes `Validator` + `ValidationHelper` (`app/api/validation_types/loan-types.js`).
   - Volá ABL, sestavuje `dtoOut` (včetně `uuAppErrorMap`) a překládá `DomainError` z ABL na `UseCaseError` (`app/api/errors/loan-error.js`: HTTP `400`, `404`, `409`, `503`).
2. **ABL (`app/abl/`)**:
   - Čistý JavaScript bez závislosti na `uu_appg01_server`, realizovaný factory funkcemi s Dependency Injection (`createHealthAbl`, `createItemAbl`, `createLoanAbl`).
   - Řídí cross-DB referenční integritu (ověření uživatele a položky v PostgreSQL před zápisem výpůjčky do MongoDB), ochranu proti souběhu (`reserveUnit`) a Saga kompenzaci (`releaseUnit` v `catch` bloku při selhání zápisu do MongoDB).
   - Při porušení doménových pravidel vyhazuje `DomainError` (`USER_NOT_FOUND`, `ITEM_NOT_FOUND`, `ITEM_NOT_AVAILABLE`, `SERVICE_UNAVAILABLE`).
3. **DAO (`app/dao/`)**:
   - **PostgreSQL** (`app/dao/db/pg-pool.js`, `user-pg-dao.js`, `item-pg-dao.js`): parametrizované dotazy nad `pg` Pool, atomická rezervace přes podmíněný `UPDATE ... WHERE id = $1 AND reserved_count < total RETURNING *`. Tabulky: `hktntstb_users`, `hktntstb_items` (DB `workshop`).
   - **MongoDB** (`app/dao/db/mongo-client.js`, `loan-mongo-dao.js`): přímý oficiální driver `mongodb` v6 oddělený od interního `uuAppObjectStore`. Kolekce: `hktntstb_loans` (DB `workshop`).

---

## Požadavky a spuštění

### 1. Spuštění databází (Docker Compose)
V kořenu repozitáře spusťte PostgreSQL 16 a MongoDB 7:
```bash
docker compose up -d
```
> Pokud je na hostiteli již obsazen port `5432`, nastavte např. `POSTGRES_PORT=5433 docker compose up -d` a odpovídající port uveďte v `.env`.

### 2. Konfigurace obou databází
Vytvořte lokální soubor `uu_hktntstb_maing01-server/.env` z připravené šablony `.env.example` (soubor `.env` je v `.gitignore` a necommituje se):
```bash
cp uu_hktntstb_maing01-server/.env.example uu_hktntstb_maing01-server/.env
```

Výchozí proměnné v `.env`:
```env
DATABASE_URL=postgresql://student:workshop-only@127.0.0.1:5432/workshop
MONGODB_URI=mongodb://student:workshop-only@127.0.0.1:27017/workshop?authSource=admin
```

Interní metadata `uuAppServer` (`sysUuSubAppInstance`, `sysUuAppWorkspace`) jsou konfigurována v `uu_hktntstb_maing01-server/env/development.json` a směřují do oddělené databáze `uu_hktntstb` na stejném MongoDB serveru:
- `port`: `8080`
- `asid`: `11111111111111111111111111111111`
- `awid`: `22222222222222222222222222222222`
- `uuSubAppDataStoreMap.primary`: `mongodb://student:workshop-only@127.0.0.1:27017/uu_hktntstb?authSource=admin`

### 3. Instalace závislostí, inicializace a start serveru
```bash
npm --prefix uu_hktntstb_maing01-server ci
npm --prefix uu_hktntstb_maing01-server run app:init
npm --prefix uu_hktntstb_maing01-server run db:seed
npm --prefix uu_hktntstb_maing01-server start
```
> Poznámka: Po prvním `app:init` nebo po úpravě `mappings.json` / `profiles.json` je potřeba server restartovat (`npm start`), aby se obnovila in-memory cache `uuAppWorkspace`.

---

## Inicializace dat, reset a výkonnostní analýza MongoDB

- **Idempotentní seed (`db:seed`)**: vytvoří tabulky `hktntstb_users` (2 uživatelé: `user-1`, `user-2`) a `hktntstb_items` (3 položky: `item-1` s `total=1`, `item-2` s `total=3`, `item-3` s `total=2`) včetně `CHECK` omezení.
  ```bash
  npm --prefix uu_hktntstb_maing01-server run db:seed
  ```
- **Reset do čistého stavu pro demo (`db:reset`)**: vyprázdní kolekci `hktntstb_loans`, znovu provede seed a nastaví `reserved_count = 0` v PostgreSQL.
  ```bash
  npm --prefix uu_hktntstb_maing01-server run db:reset
  ```
- **Výkonnostní analýza MongoDB (`db:seed:explain`)**: vloží 10 000 testovacích záznamů do `hktntstb_loans`, změří `explain("executionStats")` před a po vytvoření indexu `{ userId: 1 }` (`hktntstb_loans_user_id_idx`). Výsledky a interpretace jsou zdokumentovány v [docs/explain-mongodb.md](docs/explain-mongodb.md). Po spuštění benchmarku vždy proveďte `npm --prefix uu_hktntstb_maing01-server run db:reset`.
  ```bash
  npm --prefix uu_hktntstb_maing01-server run db:seed:explain
  npm --prefix uu_hktntstb_maing01-server run db:reset
  ```

---

## Příklady API volání (`curl`)

Základní URL lokální instance:
```bash
export BASE_URL="http://127.0.0.1:8080/uu-hktntstb-maing01/11111111111111111111111111111111-22222222222222222222222222222222"
```

1. **Health check (`GET health`) — 200**
   ```bash
   curl -s "$BASE_URL/health"
   ```
2. **Seznam položek s dostupností (`GET item/list`) — 200**
   ```bash
   curl -s "$BASE_URL/item/list"
   ```
3. **Vytvoření výpůjčky (`POST loan/create`, happy path) — 200**
   ```bash
   curl -s -X POST "$BASE_URL/loan/create" \
     -H "Content-Type: application/json" \
     -d '{"userId":"user-1","itemId":"item-1"}'
   ```
4. **Konflikt při vyčerpané dostupnosti (`POST loan/create`) — 409**
   ```bash
   curl -s -i -X POST "$BASE_URL/loan/create" \
     -H "Content-Type: application/json" \
     -d '{"userId":"user-2","itemId":"item-1"}'
   ```
5. **Neplatný vstup (`POST loan/create`, whitespace-only) — 400**
   ```bash
   curl -s -i -X POST "$BASE_URL/loan/create" \
     -H "Content-Type: application/json" \
     -d '{"userId":"   ","itemId":"item-2"}'
   ```
6. **Neexistující uživatel (`POST loan/create`) — 404**
   ```bash
   curl -s -i -X POST "$BASE_URL/loan/create" \
     -H "Content-Type: application/json" \
     -d '{"userId":"user-does-not-exist","itemId":"item-2"}'
   ```
7. **Výpůjčky uživatele (`GET loan/listByUser`) — 200**
   ```bash
   curl -s "$BASE_URL/loan/listByUser?userId=user-1"
   ```

Připravené kolekce požadavků jsou také v:
- VS Code REST Client: [requests/demo.http](requests/demo.http)
- Insomnia workspace export: [uu_hktntstb_maing01-server/test/insomnia/insomnia-workspace.json](uu_hktntstb_maing01-server/test/insomnia/insomnia-workspace.json)

---

## Testy, statická analýza a reporty

- **Offline unit testy ABL (Jest, bez DB a sítě):**
  ```bash
  cd uu_hktntstb_maing01-server && npx jest test/item test/loan
  ```
- **Kompletní testovací sada (`uu_appg01_devkit test`):**
  ```bash
  npm --prefix uu_hktntstb_maing01-server test
  ```
- **ESLint v9 statická analýza:**
  ```bash
  npm --prefix uu_hktntstb_maing01-server run lint
  ```
- **Generování HTML/JSON reportů (`reports/eslint-report.{html,json}`, `reports/jest-report.{html,json}`, coverage v `target/coverage/index.html`):**
  ```bash
  npm --prefix uu_hktntstb_maing01-server run report
  ```
- **Ověření souběhu (concurrency test proti běžícímu serveru):**
  ```bash
  npm --prefix uu_hktntstb_maing01-server run verify:concurrency
  ```

---

## Známá omezení

1. **Profil `Public` bez autentizace:** Aplikační endpointy (`health`, `item/list`, `loan/create`, `loan/listByUser`) jsou v rámci workshopového zadání zpřístupněny pod profilem `Public` bez OIDC/JWT autentizace a autorizace na konkrétní identitu uživatele. V produkčním nasazení je nutné převzít identitu z ověřené session/tokenu a omezit profily v `app/config/profiles.json`.
2. **Zbytkové riziko u Saga kompenzace:** Mezi PostgreSQL a MongoDB neexistuje nativní distribuovaná ACID transakce. Pokud při `loan/create` selže zápis do MongoDB, ABL zavolá kompenzační `releaseUnit` v PostgreSQL. V krajním případě pádu Node.js procesu nebo výpadku sítě přesně mezi rezervací v PostgreSQL a dokončením zápisu/kompenzace může zůstat rezervovaný kus „viset“ bez odpovídajícího záznamu výpůjčky (řešením v produkci je Outbox pattern + periodická rekonciliace).
