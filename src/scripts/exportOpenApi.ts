import {writeFileSync} from "node:fs";
import {resolve} from "node:path";
import {buildApp} from "../app";

//Writes the OpenAPI spec to openapi.json, without connecting to a database or starting the server.
//The frontend generates its API types from this file (npm run gen:api in bookfrontend).
(async () => {
    const app = buildApp();
    await app.ready();
    const out = resolve(__dirname, "../../openapi.json");
    writeFileSync(out, JSON.stringify(app.swagger(), null, 2) + "\n");
    console.log(`OpenAPI spec written to ${out}`);
    await app.close();
})().catch((err) => {
    console.error(err);
    process.exit(1);
});
