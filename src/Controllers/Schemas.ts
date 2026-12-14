import {ReadingStatus} from "../Model/ReadingList";
import {RoleTitle} from "../Services/RoleService";

//Schema pieces shared by several controllers

export const errorSchema = {
    type: "object",
    properties: {
        statusCode: {type: "integer"},
        error: {type: "string"},
        message: {type: "string"},
    }
} as const;

//The API uses lowercase role names, the DB stores them capitalized
export const apiRoleNames = Object.values(RoleTitle).map(t => t.toLowerCase());

//The enums are numeric, so Object.values would also return the numbers. Only keep the names ("A2", "Short", ...)
export const enumNames = (e: object) => Object.keys(e).filter(key => isNaN(Number(key)));

//Book id -> ReadingStatus, every book on the list gets an entry
export const statusResponseProperty = {
    type: 'object',
    additionalProperties: {type: 'string', enum: Object.values(ReadingStatus)},
} as const;
