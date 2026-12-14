import {FastifyInstance} from "fastify";
import {getAdvice} from "../Services/AdviceService";

export default function BookAdviceController(fastify: FastifyInstance) {
    fastify.get<{Querystring: {amount: number}}>('/advice', {
        schema: {
            summary: "Get book advice",
            description: "Get a list of recommended books, each with a motivation. " +
                "Logged in users with a reading profile get books matched to their profile, everyone else gets random books.",
            tags: ['books'],
            querystring: {
                type: 'object',
                properties: {
                    amount: {type: 'integer', minimum: 1, maximum: 20, default: 5},
                }
            },
            response: {
                200: {
                    type: 'array',
                    items: {
                        allOf: [
                            {$ref: "Book#"},
                            {type: 'object', required: ['motivation'], properties: {motivation: {type: 'string'}}},
                        ]
                    }
                },
            }
        }
    }, async (req) => {
        const userId = req.user ? Number(req.user.userid) : undefined;
        return getAdvice(userId, req.query.amount);
    })

}
