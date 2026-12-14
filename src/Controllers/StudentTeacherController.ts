import {FastifyInstance} from "fastify";
import {requireRole, RoleTitle} from "../Services/RoleService";
import {getLinkedStudent, linkTeacher, listStudents, listTeachers, unlinkTeacher} from "../Services/StudentTeacherService";
import {addBook, getReadingList} from "../Services/ReadingListService";
import {errorSchema, statusResponseProperty} from "./Schemas";

const userIdParam = (name: string) => ({
    type: "object",
    required: [name],
    properties: {
        [name]: {type: "integer", minimum: 1},
    }
});

const readingListResponse = {
    type: 'object',
    required: ['userID', 'book', 'status'],
    properties: {
        userID: {type: 'integer'},
        _id: {type: 'string'},
        //Book IDs when onlyId=true, full Book objects otherwise
        book: {type: 'array', items: {anyOf: [{type: 'string'}, {$ref: "Book#"}]}},
        status: statusResponseProperty,
    }
} as const;

export default function StudentTeacherController(fastify: FastifyInstance) {
    // ---- Student side: a student links themselves to a teacher ----

    fastify.get("/teachers", {
        preHandler: requireRole(RoleTitle.Student),
        schema: {
            summary: "Fetch all teachers",
            description: "Fetch every teacher, with linked=true for the teachers the logged in student is linked to. Student role required",
            tags: ['student-teacher'],
            response: {
                200: {
                    type: 'array',
                    items: {
                        type: 'object',
                        required: ['id', 'userName', 'linked'],
                        properties: {
                            id: {type: 'integer'},
                            userName: {type: 'string'},
                            linked: {type: 'boolean'},
                        }
                    }
                },
                401: errorSchema,
                403: errorSchema,
            }
        }
    }, async (req) => {
        return listTeachers(Number(req.user!.userid));
    })

    fastify.post<{Params: {teacherId: number}}>("/teachers/:teacherId/link", {
        preHandler: requireRole(RoleTitle.Student),
        schema: {
            summary: "Link yourself to a teacher",
            description: "Link the logged in student to a teacher, so the teacher can view and add to their reading list. Student role required",
            tags: ['student-teacher'],
            params: userIdParam('teacherId'),
            response: {
                204: {type: 'null', description: "Linked"},
                401: errorSchema,
                403: errorSchema,
                404: errorSchema,
                409: errorSchema,
            }
        }
    }, async (req, res) => {
        await linkTeacher(Number(req.user!.userid), req.params.teacherId);
        await res.code(204).send();
    })

    fastify.delete<{Params: {teacherId: number}}>("/teachers/:teacherId/link", {
        preHandler: requireRole(RoleTitle.Student),
        schema: {
            summary: "Unlink yourself from a teacher",
            description: "Remove the link between the logged in student and a teacher. Student role required",
            tags: ['student-teacher'],
            params: userIdParam('teacherId'),
            response: {
                204: {type: 'null', description: "Unlinked"},
                401: errorSchema,
                403: errorSchema,
                404: errorSchema,
            }
        }
    }, async (req, res) => {
        await unlinkTeacher(Number(req.user!.userid), req.params.teacherId);
        await res.code(204).send();
    })

    // ---- Teacher side: only linked students are visible ----

    fastify.get<{Querystring: {profileOnly: boolean}}>("/students", {
        preHandler: requireRole(RoleTitle.Teacher),
        schema: {
            summary: "Fetch your linked students",
            description: "Fetch the students linked to the logged in teacher, together with their reading profile. " +
                "By default only students who filled in a reading profile are returned, use ?profileOnly=false to also get the others (readingProfile is then null). Teacher role required",
            tags: ['student-teacher'],
            querystring: {
                type: 'object',
                properties: {
                    profileOnly: {type: 'boolean', default: true},
                }
            },
            response: {
                200: {
                    type: 'array',
                    items: {
                        type: 'object',
                        required: ['id', 'userName', 'email', 'readingProfile'],
                        properties: {
                            id: {type: 'integer'},
                            userName: {type: 'string'},
                            email: {type: 'string'},
                            readingProfile: {anyOf: [{$ref: "ReadingProfile#"}, {type: 'null'}]},
                        }
                    }
                },
                401: errorSchema,
                403: errorSchema,
            }
        }
    }, async (req) => {
        return listStudents(Number(req.user!.userid), req.query.profileOnly);
    })

    fastify.get<{Params: {studentId: number}, Querystring: {onlyId: boolean}}>("/students/:studentId/readinglist", {
        preHandler: requireRole(RoleTitle.Teacher),
        schema: {
            summary: "Fetch a linked student's reading list",
            description: "Fetch the reading list of a student linked to the logged in teacher. Use ?onlyId=true to only get the book IDs. Teacher role required",
            tags: ['student-teacher'],
            params: userIdParam('studentId'),
            querystring: {
                type: 'object',
                properties: {
                    onlyId: {type: 'boolean', default: false},
                }
            },
            response: {
                200: readingListResponse,
                401: errorSchema,
                403: errorSchema,
                404: errorSchema,
            }
        }
    }, async (req) => {
        const student = await getLinkedStudent(Number(req.user!.userid), req.params.studentId);
        //Don't create a list for the student just because the teacher looked, an empty one is returned instead
        return getReadingList(student.id, req.query.onlyId);
    })

    fastify.post<{Params: {studentId: number}, Body: {book: string, onlyId?: boolean}}>("/students/:studentId/readinglist", {
        preHandler: requireRole(RoleTitle.Teacher),
        schema: {
            summary: "Add a book to a linked student's reading list",
            description: "Add a catalogue item to the reading list of a student linked to the logged in teacher. Set onlyId to true to only get the book IDs back. Teacher role required",
            tags: ['student-teacher'],
            params: userIdParam('studentId'),
            body: {
                type: "object",
                required: ["book"],
                properties: {
                    book: {type: "string"},
                    onlyId: {type: "boolean", default: false},
                }
            },
            response: {
                200: readingListResponse,
                400: errorSchema,
                401: errorSchema,
                403: errorSchema,
                404: errorSchema,
            }
        }
    }, async (req) => {
        const student = await getLinkedStudent(Number(req.user!.userid), req.params.studentId);
        return addBook(student.id, req.body.book, req.body.onlyId);
    })
}
