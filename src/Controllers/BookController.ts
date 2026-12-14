import {FastifyInstance} from "fastify";
import {MaterialType} from "../Model/Book";
import {BookFilter, findBooks, getBookById, getGenres} from "../Services/BookService";
import {errorSchema as ErrorResponse} from "./Schemas";

interface BooksQuery extends BookFilter {
    qpage: number;
    qlimit: number;
}

export default function BookController(fastify: FastifyInstance) {
    fastify.get<{Querystring: BooksQuery}>('/books', {
        schema: {
            summary: "Fetch books (paginated, filterable)",
            description: "Fetch a page of books together with paging metadata. title and author match case-insensitively on a substring; the array filters match books that have at least one of the given values, and different filters are combined with AND",
            tags: ['books'],
            querystring: {
                type: 'object',
                properties: {
                    qpage: {type: 'integer', minimum: 1, default: 1},
                    qlimit: {type: 'integer', minimum: 1, default: 10},
                    title: {type: 'string', minLength: 1},
                    author: {type: 'string', minLength: 1},
                    genre: {type: 'array', items: {type: 'string'}},
                    tags: {type: 'array', items: {type: 'string'}},
                    readingLevel: {type: 'array', items: {type: 'string', enum: ['2F', '3F', '3F+']}},
                    materialType: {type: 'array', items: {type: 'string', enum: Object.values(MaterialType)}},
                }
            },
            response: {
                200: {
                    type: 'object',
                    required: ['meta', 'books'],
                    properties: {
                        meta: {
                            type: 'object',
                            required: ['total', 'page', 'limit'],
                            properties: {
                                total: {type: 'integer'},
                                page: {type: 'integer'},
                                limit: {type: 'integer'},
                            }
                        },
                        books: {type: 'array', items: {$ref: "Book#"}},
                    }
                },
                400: ErrorResponse,
            }
        }
    }, async (req) => {
        //Schema validates and applies the defaults, so these are always positive integers
        const {qpage, qlimit, ...filter} = req.query;
        return findBooks(qpage, qlimit, filter);
    })

    fastify.get('/books/genres', {
        schema: {
            summary: "Fetch all genres",
            description: "Fetch every genre that is used by at least one book, sorted alphabetically",
            tags: ['books'],
            response: {
                200: {type: 'array', items: {type: 'string'}},
            }
        }
    }, async () => {
        return getGenres();
    })

    fastify.get<{Params: {bookId: string}}>('/books/:bookId', {
        schema: {
            summary: "Fetch a single book",
            description: "Fetch a single book by its id",
            tags: ['books'],
            params: {
                type: 'object',
                required: ['bookId'],
                properties: {
                    //MongoDB ObjectId
                    bookId: {type: 'string', pattern: '^[0-9a-fA-F]{24}$'},
                }
            },
            response: {
                200: {$ref: "Book#"},
                400: ErrorResponse,
                404: ErrorResponse,
            }
        }
    }, async (req) => {
        return getBookById(req.params.bookId);
    })
}
