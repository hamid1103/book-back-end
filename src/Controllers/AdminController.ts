import {FastifyInstance} from "fastify";
import {parseRoleTitle, requireRole, RoleTitle} from "../Services/RoleService";
import {changeUserRole, listUsers} from "../Services/UserService";
import {apiRoleNames, errorSchema} from "./Schemas";

export default function AdminController(fastify: FastifyInstance) {
    fastify.get<{Querystring: {q?: string}}>("/users", {
        preHandler: requireRole(RoleTitle.Admin),
        schema: {
            summary: "Fetch all users",
            description: "Fetch every user with their active role. Use ?q= to search on username or email (case insensitive). Admin role required",
            tags: ['admin'],
            querystring: {
                type: "object",
                properties: {
                    q: {type: "string"},
                }
            },
            response: {
                200: {
                    type: "array",
                    items: {
                        type: "object",
                        required: ["id", "userName", "email", "role"],
                        properties: {
                            id: {type: "integer"},
                            userName: {type: "string"},
                            email: {type: "string"},
                            role: {type: "string", enum: apiRoleNames},
                        }
                    }
                },
                401: errorSchema,
                403: errorSchema,
            }
        }
    }, async (req) => {
        const users = await listUsers(req.query.q);
        return users.map(u => ({...u, role: u.role.toLowerCase()}));
    })

    fastify.put<{Params: {userId: number}, Body: {role: string}}>("/users/:userId/role", {
        preHandler: requireRole(RoleTitle.Admin),
        schema: {
            summary: "Assign a role to a user",
            description: "Make the given role the user's active role. Admins can't change their own role, so they can't lock themselves out. Admin role required",
            tags: ['admin'],
            params: {
                type: "object",
                required: ["userId"],
                properties: {
                    userId: {type: "integer", minimum: 1},
                }
            },
            body: {
                type: "object",
                required: ["role"],
                properties: {
                    role: {type: "string", enum: apiRoleNames},
                }
            },
            response: {
                200: {
                    type: "object",
                    required: ["id", "userName", "role"],
                    properties: {
                        id: {type: "integer"},
                        userName: {type: "string"},
                        role: {type: "string", enum: apiRoleNames},
                    }
                },
                400: errorSchema,
                401: errorSchema,
                403: errorSchema,
                404: errorSchema,
            }
        }
    }, async (req) => {
        //The schema enum already guarantees a valid role
        const user = await changeUserRole(Number(req.user!.userid), req.params.userId, parseRoleTitle(req.body.role)!);
        return {...user, role: user.role?.toLowerCase()};
    })
}
