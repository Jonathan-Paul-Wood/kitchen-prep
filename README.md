# Kitchen Prep

Kitchen Prep is a shared household kitchen with individual logins. Run it on one machine with Docker Compose v2 or later. No external services or API keys are required. The only optional online feature is fetching a recipe URL.

## Architecture and upgrades

Kitchen Prep 2 runs React 19 and TypeScript on the Next.js App Router with Node.js 24. The client lives in src/Kitchen.tsx. Next route handlers under src/app serve the existing /v1 API. The src/server modules handle SQLite transactions, accounts, imports and inventory. The USDA catalog builder and backup utility also run on Node.js. The packaged OpenAPI document describes the version 1 HTTP contract.

The upgrade keeps SQLite schema version 1, the existing Compose volume, attachment names, sessions, Argon2 passwords and browser hash routes. Keep the original Compose project name and DATA_ROOT. Back up first and keep the original image. If APP_VERSION was explicitly pinned in .env, update it to 2.0.0. Rebuild with the launch command. No data export or conversion is required. A new setup screen on a previously configured household means you should verify the volume before creating another account.

For development use Node 24. Run npm ci, npm run catalog, then npm run dev. Next development defaults to port 3000. Use a separate disposable DATA_ROOT, which defaults to ./data outside Docker. Run npm run check and npm run build before npm test. The tests start a production Next server on loopback port 3198 and use temporary data.

## Launch

```sh
docker compose up --build -d --wait
docker compose ps
docker compose logs -f --tail 100
```

Open http://127.0.0.1:8080 or the HTTP_PORT in .env. This workspace uses 8088. Create the first admin locally before giving anyone else access. Use People to add accounts and reset passwords. All members can view household information and log food for each other. Only admins can manage accounts and inspect the audit history.

Use `docker compose stop`, `start` or `restart` for ordinary operation. `docker compose down` preserves the named volume. Never add -v unless intentionally erasing all data.

## Everyday use

1. Ingredients contains editable household foods. Search the USDA catalog to copy more into the kitchen. The catalog shows the first 40 matches. Narrow broad searches. Use a separate record for cooked and raw foods. The CSV importer accepts up to 1,000 rows at a time, with commas in fields quoted. See [the sample](examples/ingredients.csv). Nutrient headers are exact and include units. Unspecified values should be blank.
2. Add ingredient measures in grams per unit, such as grams per cup or per egg. Use the appropriate density for volume conversions. Grams, kg, lb and oz are built in. Ingredient tags are descriptive and are not allergen guarantees.
3. Recipes contain quantities for the full yield. Add pictures or a PDF in the instruction editor. The editor stores Markdown. Import accepts public HTTP(S) URLs, saved HTML or JSON containing a Schema.org Recipe. It takes the first matching recipe, retains ingredient lines and suggests simple matches. Review the yield, preparation state and conversions. Sites requiring sign-in or JavaScript may require manual entry. Upload photos separately.
4. Plan a meal with a number of servings per recipe. Build a shopping list from the meal, a recipe or several sources in the list editor. Meal quantities scale by servings divided by recipe yield. Optionally subtract stock once after adding all items. Prices are USD per chosen number of grams. Suggestions average the latest three confirmed list prices normalized per 100 g. Untouched estimates and missing prices do not contribute. Totals include estimates and skip unknowns.
5. Check purchased items and complete the list to add just those quantities to Pantry. Prepare a planned meal to deduct ingredients and put it in Fridge. Shortages must be explicitly accepted. Include total cooked weight excluding containers for weighed portions.
6. Log each person’s fraction of the original whole meal or weight. Portions assume a uniform mix. Remaining portions stay in Fridge. Create a leftover meal to transfer a fraction to another date without drawing stock again. From Pantry, Log snack consumes a single food immediately. Bin removes stock or meal portions and records a reason without logging consumption.
7. Nutrition uses nutrient snapshots taken at preparation. Corrections to a log update fridge availability. Changes to ingredients never rewrite those snapshots. Asterisks mark partial totals, dashes indicate unknowns. No cooking-loss or absorption adjustment is inferred. The trend chart includes logged days only. Enter local household dates and times consistently across devices.
8. Completed purchases and prepared meals are locked. Check quantities before confirming. Lists and history are intended for household scale. Refresh to see other devices' changes. Favorites and appearance are saved in this browser.

## Configuration

Copy .env.example to .env if needed. Reapply with `docker compose up -d --wait`. The defaults are 2 CPU cores, 1 GiB memory, localhost port 8080 and named volume kitchen_data mounted at /data. Allow 2 cores, 4 GB RAM and 4 GB free space for building plus storage for uploads. No GPU is required. Docker caps log files at three of 10 MB each. Attachments accept JPEG, PNG, GIF and PDF up to 8 MB each.

- APP_VERSION selects the local image tag. HTTP_PORT is the host port. BIND_ADDRESS defaults to 127.0.0.1. For LAN use, complete setup first, use an HTTPS reverse proxy, restrict network access and set SECURE_COOKIE=true. Leave that false for localhost HTTP.
- DATA_ROOT can point to a precreated absolute host directory writable by UID 10001. Changing it selects a different dataset. CPU_LIMIT and MEMORY_LIMIT control container resources.
- URL_IMPORT=false disables online fetching. REQUEST_TIMEOUT_SECONDS defaults to 12 for each connection/read. Public pages are requested from the server, so websites can see the server's IP. Do not paste URLs with private tokens.

## Backup, transfer and recovery

Run the following in a POSIX shell or PowerShell 7.4+ with binary redirection. The archive includes a consistent SQLite backup and attachments. Protect it as private data. Avoid changes to files while backing up.

```sh
docker compose exec -T kitchen node scripts/backup.mts > kitchen.tar.gz
docker save -o kitchen-image.tar kitchen-prep:2.0.0
```

For restoration, use a fresh Compose volume or set DATA_ROOT to an empty directory owned by UID 10001. Keep the prior data until verified. In a POSIX shell use the following commands.

```sh
docker load -i kitchen-image.tar
docker compose run --rm -T --no-deps kitchen node scripts/backup.mts --restore < kitchen.tar.gz
docker compose up -d --wait
```

On Windows, the restore command with input redirection can be run in Command Prompt. Restoring clears sessions. Before upgrading, save both image and backup. The initial schema uses SQLite user_version 1. For rollback restore the matching data and image into a fresh location. Avoid opening a newer database with an older image.

## API and verification

GET /health is public. The OpenAPI schema is at /openapi.json. Use a local OpenAPI viewer for interactive documentation. Use a cookie session and include X-Kitchen: 1 for every write. Example after creating the administrator, using an existing local session cookie file and replacing the host port as needed:

```sh
curl -b cookies.txt http://127.0.0.1:8080/v1/state
curl -b cookies.txt -H 'X-Kitchen: 1' -H 'Content-Type: application/json' -d '{"food":17,"qty":200}' http://127.0.0.1:8080/v1/actions/stock
docker run --rm kitchen-prep:2.0.0 npm test
```

POST /v1/login accepts username and password. GET /v1/state returns household records. POST /v1/{kind} creates or edits ingredients, recipes, meals, shopping or people. Send id and rev when updating. Inventory and consumption actions are transactional. POST /v1/actions/consume accepts a meal id and entries with person id, local ISO date/time and fraction. Admin audit changes are stored as old/new pairs.

The Docker build runs TypeScript checking. Run tests/browser.cjs with Playwright and Chromium **only against a fresh disposable server at 127.0.0.1:8080**. It creates test credentials and exercises checkout, meal preparation, consumption, dark mode, a saved recipe and price averaging. The test never needs your main volume.

If startup fails, inspect Compose logs, check volume ownership and try an unused HTTP_PORT. If a record changed, reload before editing it again. A blank catalog requires rebuilding the image with the catalog source files present.

## Data and import research

- [FoodData Central](https://fdc.nal.usda.gov/) publishes CC0 food data. Bundled [USDA downloads](https://fdc.nal.usda.gov/download-datasets/) are SR Legacy April 2018 and Foundation Foods April 2025. catalog/build.mts generates the local reference DB. The image contains 8,204 records including foods that occur in both sources.
- [USDA Flavonoids 3.3](https://catalog.data.gov/dataset/usda-database-for-the-flavonoid-content-of-selected-foods-release-3-3-march-2018) provides additional compound values. FLAV_DAT and NUTR_DEF were exported from the Access download with mdb-export and joined by NDB number to SR Legacy. Coverage is limited. See also [USDA isoflavone research](https://www.ars.usda.gov/news-events/news/research-news/2008/database-of-isoflavone-compounds-in-foods-updated/).
- [Open Food Facts](https://support.openfoodfacts.org/help/en-gb/12-api-data-reuse/94-are-there-conditions-to-use-the-api) is a separate ODbL option for packaged products. [Wikibooks Cookbook](https://en.wikibooks.org/wiki/Cookbook%3ARecipes) is an open collection with [attribution and share-alike terms](https://en.wikibooks.org/wiki/Copyright). [Open Recipes](https://github.com/fictive-kin/openrecipes) lacks instructions. The seven included recipes are original.
- [Structured Recipe data](https://developers.google.com/search/docs/appearance/structured-data/recipe) is the supported web interchange format. [Paprika](https://paprikaapp.com/help/v3/windows/) offers HTML and native archives, [CookBook](https://help.cookbookmanager.com/en/article/how-do-i-bulk-export-or-back-up-all-of-my-recipes-1o6k9my/) offers text, PDF and native backups, and [Mealie](https://mealie.io/documentation/getting-started/features/) supports structured JSON. Native archives and arbitrary PDFs are not supported by this importer.


