import {FastifyInstance} from "fastify";
import {signIn, signUp} from "../Services/AuthService";
import {getUserProfile} from "../Services/UserService";
import {apiRoleNames} from "./Schemas";

// Kept in sync with RegOps.schema.body below manually — not derived automatically.
interface RegisterBody {
    username: string;
    password: string;
    email: string;
}

// Kept in sync with SignOps.schema.body below manually — not derived automatically.
interface LoginBody {
    username?: string | null;
    password: string;
    email?: string | null;
}

/**
 * @type {import('fastify').RouteShorthandOptions}
 * @const
 */
const SignOps = {
    schema: {
        summary: "Log in a user",
        description: 'Log in with a username or email and password',
        body: {
            type: 'object',
            required: ['password'],
            properties: {
                username: {type: ['string', 'null']},
                password: {type: 'string'},
                email: {
                    type: ['string', 'null'],
                }
            }
        },
        response: {
            '2xx': {
                type: 'object',
                required: ['access_token'],
                properties: {
                    access_token: {type: 'string'},
                }
            }
        }
    }
}

/**
 * @type {import('fastify').RouteShorthandOptions}
 * @const
 */
const RegOps = {
    schema: {
        summary: "Register a User",
        body: {
            type: 'object',
            required: ['username', 'password', 'email'],
            properties: {
                username: {type: 'string'},
                password: {type: 'string'},
                email: {
                    type: 'string',
                }
            }
        },
        response: {
            '2xx': {
                type: 'object',
                required: ['access_token'],
                properties: {
                    access_token: {type: 'string'},
                }
            }
        }
    }
}

/**
 * @type {import('fastify').RouteShorthandOptions}
 * @const
 */
const MeOps = {
    schema: {
        summary: "Get the current user",
        description: 'Returns the profile and role of the currently logged in user',
        response: {
            '2xx': {
                type: 'object',
                required: ['id', 'userName', 'email'],
                properties: {
                    id: {type: 'integer'},
                    userName: {type: 'string'},
                    email: {type: 'string'},
                    role: {type: ['string', 'null'], enum: [...apiRoleNames, null]},
                }
            },
            401: {
                type: 'object',
                properties: {
                    message: {type: 'string'},
                }
            }
        }
    }
}

export default function AuthController(fastify: FastifyInstance) {

    fastify.post<{ Body: RegisterBody }>("/register", RegOps, async (request) => {
        return await signUp(request.body.username, request.body.password, request.body.email)
    })

    fastify.post<{ Body: LoginBody }>("/login", SignOps, async (request) => {
        return await signIn(request.body.username, request.body.password, request.body.email)
    })

    fastify.get("/me", MeOps, async (request, reply) => {
        if (!request.user) return reply.code(401).send({message:"Unauthorized"})
        const user = await getUserProfile(request.user.userid);
        if (!user) return reply.code(401).send({message: "Unauthorized"})
        return {...user, role: user.role?.toLowerCase()};
    })
}