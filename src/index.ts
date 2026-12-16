import * as mongoose from "mongoose";
import {loadEnvFile} from "node:process";
import {existsSync} from "node:fs";

//.env is optional: in Docker and CI the variables come from the environment
if (existsSync(".env")) loadEnvFile();

//ENV Vars
const MONGOSTRING = process.env.MONGOSTRING;
if (!MONGOSTRING)
    throw new Error("MongoDB connection string required in .env");

import {buildApp} from "./app";
import {seedRoles} from "./Services/RoleService";

//Setup everything
(async () => {
    console.log("Starting Setup");

    console.log("Connecting to MongoDB");
    await mongoose.connect(MONGOSTRING);

    //The schema is managed by migrations (npm run db:migrate), not sequelize.sync()
    console.log("Seeding roles");
    await seedRoles();
})()


//Fastify Server Starts loading here
const fastify = buildApp({
    logger: true
})

// Run the server!
//HOST=0.0.0.0 in Docker, so other containers can reach the API. Defaults to localhost for local dev
fastify.listen({port: 3000, host: process.env.HOST ?? "localhost"}, function (err) {
    if (err) {
        fastify.log.error(err)
        process.exit(1)
    }
    // Server is now listening on ${address}
})
