import {FastifyInstance} from "fastify";
import UnauthorizedError from "../Types/Errors/UnauthorizedError";
import {LanguageLevel, ReadingLength, ReadingMotivation} from "../Model/ReadingProfile";
import {
    createReadingProfile,
    deleteReadingProfile,
    getReadingProfile,
    ReadingProfileInput as ReadingProfileBody,
    updateReadingProfile,
} from "../Services/ReadingProfileService";
import {enumNames, errorSchema} from "./Schemas";

const readingProfileBodySchema = {
    type: "object",
    required: ["languageLevel", "genre", "length", "ReadingMotivation"],
    additionalProperties: false,
    properties: {
        languageLevel: {type: "string", enum: enumNames(LanguageLevel)},
        genre: {type: "array", items: {type: "string"}},
        length: {type: "string", enum: enumNames(ReadingLength)},
        ReadingMotivation: {type: "string", enum: enumNames(ReadingMotivation)},
    }
};

export default function ReadingProfileController(fastify: FastifyInstance) {
    fastify.get("/reading-profile", {
        schema: {
            summary: "Fetch User's reading profile",
            description: "Fetch the reading profile of the logged in user. Auth Required",
            tags: ["reading-profile"],
            response: {
                200: {$ref: "ReadingProfile#"},
                401: errorSchema,
                404: errorSchema,
            }
        }
    }, async (request, res) => {
        if (!request.user) throw new UnauthorizedError("Not logged in.");
        await res.send(await getReadingProfile(Number(request.user.userid)));
    })

    fastify.post<{Body: ReadingProfileBody}>("/reading-profile", {
        schema: {
            summary: "Create reading profile",
            description: "Create a reading profile for the logged in user. A user can only have one reading profile. Auth Required",
            tags: ["reading-profile"],
            body: readingProfileBodySchema,
            response: {
                201: {$ref: "ReadingProfile#"},
                400: errorSchema,
                401: errorSchema,
                409: errorSchema,
            }
        }
    }, async (request, res) => {
        if (!request.user) throw new UnauthorizedError("Not logged in.");
        const profile = await createReadingProfile(Number(request.user.userid), request.body);
        await res.code(201).send(profile);
    })

    fastify.put<{Body: ReadingProfileBody}>("/reading-profile", {
        schema: {
            summary: "Update reading profile",
            description: "Replace the reading profile of the logged in user. Auth Required",
            tags: ["reading-profile"],
            body: readingProfileBodySchema,
            response: {
                200: {$ref: "ReadingProfile#"},
                400: errorSchema,
                401: errorSchema,
                404: errorSchema,
            }
        }
    }, async (request, res) => {
        if (!request.user) throw new UnauthorizedError("Not logged in.");
        await res.send(await updateReadingProfile(Number(request.user.userid), request.body));
    })

    fastify.delete("/reading-profile", {
        schema: {
            summary: "Delete reading profile",
            description: "Delete the reading profile of the logged in user. Auth Required",
            tags: ["reading-profile"],
            response: {
                204: {type: "null", description: "Reading Profile deleted"},
                401: errorSchema,
                404: errorSchema,
            }
        }
    }, async (request, res) => {
        if (!request.user) throw new UnauthorizedError("Not logged in.");
        await deleteReadingProfile(Number(request.user.userid));
        await res.code(204).send();
    })
}
