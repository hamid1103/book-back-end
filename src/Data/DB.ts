import {Sequelize} from "sequelize";
import {loadEnvFile} from "node:process";
import {existsSync} from "node:fs";

//.env is optional: in Docker and CI the variables come from the environment
if (existsSync(".env")) loadEnvFile();


const DBUSER = process.env.DBUSER;
const DBNAME = process.env.DBNAME;
const DBPASSWORD = process.env.DBPASSWORD;
const DBURL = process.env.DBURL;
const DBPORT = process.env.DBPORT;
if (!DBUSER || !DBNAME || !DBPASSWORD || !DBURL || !DBPORT) throw new Error("ENV File incomplete.");

const DBURI = `${DBURL}:${(DBPORT || 5432)}`;
export const sequelize = new Sequelize(`postgres://${DBUSER}:${DBPASSWORD}@${DBURI}/${DBNAME}`);