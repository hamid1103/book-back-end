import Fastify, {FastifyServerOptions} from 'fastify'

//Need to import for sequelize to register
import "./Data/DB";
//Need to import this for Sequelize to run them
import "./Model/associations";

import AuthController from "./Controllers/AuthController";
import authPlugin from "./Plugins/Auth";
import fastifyApiReference from "@scalar/fastify-api-reference";
import fastifySwagger from "@fastify/swagger";
import BookController from "./Controllers/BookController";
import ReadingListController from "./Controllers/ReadingListController";
import {MaterialType} from "./Model/Book";
import {LanguageLevel, ReadingLength, ReadingMotivation} from "./Model/ReadingProfile";
import {enumNames} from "./Controllers/ReadingProfileController";
import BookAdviceController from "./Controllers/BookAdviceController";
import ReadingProfileController from "./Controllers/ReadingProfileController";
import StudentTeacherController from "./Controllers/StudentTeacherController";
import AdminController from "./Controllers/AdminController";

// `required` matters: the frontend types are generated from these schemas (npm run gen:openapi),
// and every field that isn't listed there becomes optional (`field?: T`) in the frontend.
// Only list fields that are really always there: fast-json-stringify throws if a required field is missing.
export const ReadingProfileSchema = {
    $id: "ReadingProfile",
    type: "object",
    required: ["_id", "userID", "languageLevel", "genre", "length", "ReadingMotivation"],
    properties: {
        _id: {type: "string"},
        userID: {type: "integer"},
        languageLevel: {type: "string", enum: enumNames(LanguageLevel)},
        genre: {type: "array", items: {type: "string"}},
        length: {type: "string", enum: enumNames(ReadingLength)},
        ReadingMotivation: {type: "string", enum: enumNames(ReadingMotivation)},
    }
} as const;

export const BookSchema = {
    $id: "Book",
    type: "object",
    //author, imageUrl and sourceUrl are missing on some catalogue items
    required: ["_id", "title", "genre", "description", "readingLevel", "tags", "materialType"],
    properties: {
        _id: {type: "string"},
        title: {type: "string"},
        author: {type: "string"},
        genre: {type: "array", items: {type: "string"}},
        description: {type: "string"},
        imageUrl: {type: "string"},
        readingLevel: {type: "array", items: {type: "string"}},
        tags: {type: "array", items: {type: "string"}},
        materialType: {type: "string", enum: Object.values(MaterialType)},
        sourceUrl: {type: "string"},
    }
} as const;

//Builds the full app (plugins, swagger, routes) without connecting to MongoDB or listening,
//so it can also be used to export the OpenAPI spec (src/scripts/exportOpenApi.ts)
export function buildApp(opts: FastifyServerOptions = {}) {
    const fastify = Fastify(opts)

    fastify.register(authPlugin);
    fastify.register(fastifySwagger, {
        openapi: {
            info: {
                title: 'fastify-backend',
                version: '1.0.0',
            },
        },
        //Name components after their $id ("Book") instead of "def-0", so the generated frontend types are readable
        refResolver: {
            buildLocalReference: (json, _baseUri, _fragment, i) => (json.$id as string | undefined) ?? `def-${i}`,
        },
    })
    fastify.register(fastifyApiReference, {
        routePrefix: '/reference',
    })

    // Routes are registered inside a plugin so they boot (and fire the
    // swagger `onRoute` hook) after fastifySwagger/fastifyApiReference are
    // ready. Plain fastify.get/post calls at the top level run immediately,
    // before those plugins have booted, so swagger would never see them.
    fastify.register(async (instance) => {
        instance.addSchema(BookSchema);
        instance.addSchema(ReadingProfileSchema);
        instance.get('/', {
            schema: {
                summary: 'API Home',
                description: "Doesn't do anything, but a nice way to check if your auth token is working.",
                tags: ['system'],
                response: {
                    200: {type: 'object', required: ['hello'], properties: {hello: {type: 'string'}}}
                }
            }
        }, (req, res) => {
            if (req.user) {
                res.send({hello: req.user.username})
            } else {
                res.send({hello: 'world'})
            }
        })

        instance.get('/health', {
            schema: {
                description: 'Health check',
                tags: ['system'],
                response: {
                    200: {type: 'object', required: ['status'], properties: {status: {type: 'string'}}}
                }
            }
        }, async () => ({status: 'ok'}))

        //Register Custom Controller (JUST A TS FILE FUNCTION TO SPLIT STUFF UP)
        AuthController(instance);
        BookController(instance);
        ReadingListController(instance);
        BookAdviceController(instance);
        ReadingProfileController(instance);
        StudentTeacherController(instance);
        AdminController(instance);
    })

    return fastify;
}
