import {User, Role} from "../Model/associations";
import {ReadingProfile} from "../Model/ReadingProfile";
import {getUserRole, RoleTitle} from "./RoleService";
import NotFoundError from "../Types/Errors/NotFoundError";
import ConflictError from "../Types/Errors/ConflictError";

// ---- Student side: a student links themselves to a teacher ----

//Every teacher, with linked=true for the teachers the student is linked to
export async function listTeachers(studentId: number) {
    const teachers = await User.findAll({
        attributes: ['id', 'userName'],
        include: {model: Role, attributes: [], where: {title: RoleTitle.Teacher}, through: {attributes: []}},
        order: [['userName', 'ASC']],
    });
    const student = await User.findByPk(studentId);
    const linkedIds = new Set((await student!.getTeachers({attributes: ['id']})).map(t => t.id));
    return teachers.map(t => ({id: t.id, userName: t.userName, linked: linkedIds.has(t.id)}));
}

async function isLinked(student: User, teacherId: number): Promise<boolean> {
    return (await student.getTeachers({where: {id: teacherId}, attributes: ['id']})).length > 0;
}

export async function linkTeacher(studentId: number, teacherId: number): Promise<void> {
    if (await getUserRole(teacherId) !== RoleTitle.Teacher) {
        throw new NotFoundError("Teacher not found");
    }
    const student = await User.findByPk(studentId);
    if (await isLinked(student!, teacherId)) {
        throw new ConflictError("You are already linked to this teacher");
    }
    await student!.addTeacher(teacherId);
}

export async function unlinkTeacher(studentId: number, teacherId: number): Promise<void> {
    const student = await User.findByPk(studentId);
    if (!(await isLinked(student!, teacherId))) {
        throw new NotFoundError("You are not linked to this teacher");
    }
    await student!.removeTeacher(teacherId);
}

// ---- Teacher side: only linked students are visible ----

//Teachers only get to see students that linked themselves to them
export async function getLinkedStudent(teacherId: number, studentId: number): Promise<User> {
    const teacher = await User.findByPk(teacherId);
    const student = await User.findByPk(studentId, {attributes: ['id', 'userName', 'email']});
    if (!teacher || !student || !(await teacher.hasStudent(student))) {
        throw new NotFoundError("Student not found or not linked to you");
    }
    return student;
}

//The teacher's linked students with their reading profile (null if they have none).
//With profileOnly, students without a reading profile are left out
export async function listStudents(teacherId: number, profileOnly: boolean) {
    const teacher = await User.findByPk(teacherId);
    const students = await teacher!.getStudents({
        attributes: ['id', 'userName', 'email'],
        joinTableAttributes: [],
        order: [['userName', 'ASC']],
    });
    const profiles = await ReadingProfile.find({userID: {$in: students.map(s => s.id)}}).lean();
    //_id is stringified so the profile matches ReadingProfile# inside the anyOf
    const profileByUser = new Map(profiles.map(p => [p.userID, {...p, _id: p._id.toString()}]));

    return students
        .map(s => ({id: s.id, userName: s.userName, email: s.email, readingProfile: profileByUser.get(s.id) ?? null}))
        .filter(s => !profileOnly || s.readingProfile);
}
