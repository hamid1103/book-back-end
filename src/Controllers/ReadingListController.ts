import {FastifyInstance} from "fastify";
import UnauthorizedError from "../Types/Errors/UnauthorizedError";
import {ReadingStatus} from "../Model/ReadingList";
import {addBook, getOrCreateReadingList, removeBook, replaceBooks, setStatus} from "../Services/ReadingListService";
import {statusResponseProperty} from "./Schemas";

interface GetReadingListQuery {
    onlyId: boolean;
}

export default function ReadingListController(fastify: FastifyInstance)
{
    //This design goes against regular REST-API conventions... - Claude Review
    //Corvo (Hamid): Don't matter. Saves on another call to create an empty reading list
    fastify.get<{
        Querystring: GetReadingListQuery,
    }>("/readinglist",
        { schema: {
            summary: "Fetch User's reading list",
            description: "Fetch User's reading list. Auth needed. Use ?onlyId=true to only get the book IDs",
            querystring: {
                type: 'object',
                properties: {
                    onlyId: {type: 'boolean', default: false},
                }
            },
            response: {
                '2xx': {
                    type: 'object',
                    required: ['userID', 'book', 'status'],
                    properties: {
                        userID: {type: 'integer'},
                        _id: {type: 'string'},
                        //Book IDs when onlyId=true, full Book objects otherwise
                        book: {type: 'array', items: {anyOf: [{type: 'string'}, {$ref: "Book#"}]}},
                        status: statusResponseProperty,
                    }
                },
                401: {
                    type: 'object',
                    properties: {
                        statusCode: {type: 'string'},
                        message: {type: 'string'},
                    }
                }
            }
        },
    }, async (req, res) => {
        if(!req.user)
        {
            throw new UnauthorizedError("You are not logged in");
        }
        await res.send(await getOrCreateReadingList(Number(req.user.userid), req.query.onlyId));
    })

    interface ReadingListBody {
        userID?: string;
        book: [string];
    }

    fastify.put<{Body: ReadingListBody}>("/readinglist", {
        schema: {
            summary: "Update Reading List",
            description: "Update Reading List. Auth Required",
            body: {
                type: "object",
                required: ["book"],
                properties: {
                    userID: {type: "string"},
                    book: {type: "array", items: {type: "string"}},
                }
            },
            response: {
                '2xx': {
                    type: 'object',
                    required: ['userID', 'book', 'status'],
                    properties: {
                        userID: {type: "string"},
                        book: {type: "array", items:
                            {$ref: "Book#"}
                        },
                        status: statusResponseProperty,
                    }
                }
            }
        }
    }, async (request, res) => {
        if(!request.user)
        {
            throw new UnauthorizedError("You are not logged in");
        }
        //userid is a string on the request, userID a Number in the schema
        await res.send(await replaceBooks(Number(request.user.userid), request.body.book));
    })

    fastify.post<{Body: {book: string, onlyId?: boolean}}>("/readinglist", {
        schema:
            {
                summary: "Add a book to reading list",
                description: "Add a single book to the user's reading list. Auth Required. Set onlyId to true to only get the book IDs back",
                body: {
                    type: "object",
                    required: ["book"],
                    properties: {
                        book: {type: "string"},
                        onlyId: {type: "boolean", default: false},
                    }
                },
                response: {
                    '2xx': {
                        type: 'object',
                        required: ['userID', 'book', 'status'],
                        properties: {
                            userID: {type: "string"},
                            //Book IDs when onlyId=true, full Book objects otherwise
                            book: {type: "array", items:
                                {anyOf: [{type: 'string'}, {$ref: "Book#"}]}
                            },
                            status: statusResponseProperty,
                        }
                    }
                }
            }
    }, async (req, res) => {
        if (!req.user) {
            throw new UnauthorizedError("Invalid Authorization");
        }
        await res.send(await addBook(Number(req.user.userid), req.body.book, req.body.onlyId));
    })

    fastify.delete<{Body: {book: string, onlyId?: boolean}}>("/readinglist", {
        schema:
            {
                summary: "Remove a book from reading list",
                description: "Remove a single book from the user's reading list. Auth Required. Set onlyId to true to only get the book IDs back",
                body: {
                    type: "object",
                    required: ["book"],
                    properties: {
                        book: {type: "string"},
                        onlyId: {type: "boolean", default: false},
                    }
                },
                response: {
                    '2xx': {
                        type: 'object',
                        required: ['userID', 'book', 'status'],
                        properties: {
                            userID: {type: "string"},
                            //Book IDs when onlyId=true, full Book objects otherwise
                            book: {type: 'array', items: {anyOf: [{type: 'string'}, {$ref: "Book#"}]}},
                        status: statusResponseProperty,
                        }
                    }
                }
            }
    }, async (req, res) => {
        if (!req.user) {
            throw new UnauthorizedError("You are not logged in");
        }
        await res.send(await removeBook(Number(req.user.userid), req.body.book, req.body.onlyId));
    })

    interface ReadingStatusBody {
        book: string;
        status: ReadingStatus;
        onlyId?: boolean;
    }

    fastify.patch<{Body: ReadingStatusBody}>("/readinglist", {
        schema:
            {
                summary: "Set the reading status of a book",
                description: "Mark a book as NotRead, Reading or Read. Adds the book to the reading list if it isn't on it yet. Auth Required. Set onlyId to true to only get the book IDs back",
                body: {
                    type: "object",
                    required: ["book", "status"],
                    properties: {
                        book: {type: "string"},
                        status: {type: "string", enum: Object.values(ReadingStatus)},
                        onlyId: {type: "boolean", default: false},
                    }
                },
                response: {
                    '2xx': {
                        type: 'object',
                        required: ['userID', 'book', 'status'],
                        properties: {
                            userID: {type: "string"},
                            //Book IDs when onlyId=true, full Book objects otherwise
                            book: {type: 'array', items: {anyOf: [{type: 'string'}, {$ref: "Book#"}]}},
                            status: statusResponseProperty,
                        }
                    }
                }
            }
    }, async (req, res) => {
        if (!req.user) {
            throw new UnauthorizedError("You are not logged in");
        }
        await res.send(await setStatus(Number(req.user.userid), req.body.book, req.body.status, req.body.onlyId));
    })

}