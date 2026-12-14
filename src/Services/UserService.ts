import {Op} from "sequelize";
import {User, Role, UserRole} from "../Model/associations";
import {assignRole, DEFAULT_ROLE, getUserRole, RoleTitle} from "./RoleService";
import BadRequestError from "../Types/Errors/BadRequestError";
import NotFoundError from "../Types/Errors/NotFoundError";

//The profile and active role of a user, or null if the user doesn't exist
export async function getUserProfile(userId: number | string) {
    const user = await User.findByPk(userId, {
        attributes: ['id', 'userName', 'email'],
    });
    if (!user) return null;
    return {
        id: user.id,
        userName: user.userName,
        email: user.email,
        role: await getUserRole(user.id),
    };
}

//Every user with their active role. q searches on username or email (case insensitive)
export async function listUsers(q?: string) {
    const search = q?.trim();
    //Same ordering as getUserRole, so Roles[0] is the active role, without a query per user
    const users = await User.findAll({
        attributes: ['id', 'userName', 'email'],
        where: search ? {[Op.or]: [{userName: {[Op.iLike]: `%${search}%`}}, {email: {[Op.iLike]: `%${search}%`}}]} : undefined,
        include: {model: Role, attributes: ['title'], through: {attributes: ['assignmentDate']}},
        order: [['userName', 'ASC'], [Role, UserRole, 'assignmentDate', 'DESC']],
    });
    return users.map(u => ({
        id: u.id,
        userName: u.userName,
        email: u.email,
        role: u.Roles?.[0]?.title ?? DEFAULT_ROLE,
    }));
}

//Admins can't change their own role, so they can't lock themselves out
export async function changeUserRole(actingUserId: number, userId: number, role: RoleTitle) {
    if (userId === actingUserId) {
        throw new BadRequestError("You can't change your own role");
    }
    const user = await User.findByPk(userId, {attributes: ['id', 'userName']});
    if (!user) {
        throw new NotFoundError("User not found");
    }
    await assignRole(user.id, role);
    return {id: user.id, userName: user.userName, role: await getUserRole(user.id)};
}
