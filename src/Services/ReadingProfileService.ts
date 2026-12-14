import {ReadingProfile} from "../Model/ReadingProfile";
import NotFoundError from "../Types/Errors/NotFoundError";
import ConflictError from "../Types/Errors/ConflictError";

export interface ReadingProfileInput {
    languageLevel: string;
    genre: string[];
    length: string;
    ReadingMotivation: string;
}

export async function getReadingProfile(userID: number) {
    const profile = await ReadingProfile.findOne({userID});
    if (!profile) {
        throw new NotFoundError("Reading Profile not Found");
    }
    return profile;
}

//A user can only have one reading profile
export async function createReadingProfile(userID: number, input: ReadingProfileInput) {
    if (await ReadingProfile.exists({userID})) {
        throw new ConflictError("Reading Profile already exists, use PUT to update it");
    }
    const profile = new ReadingProfile({...input, userID});
    await profile.save();
    return profile;
}

export async function updateReadingProfile(userID: number, input: ReadingProfileInput) {
    const profile = await ReadingProfile.findOneAndUpdate(
        {userID},
        input,
        {new: true, runValidators: true}
    );
    if (!profile) {
        throw new NotFoundError("Reading Profile not Found");
    }
    return profile;
}

export async function deleteReadingProfile(userID: number): Promise<void> {
    const deleted = await ReadingProfile.findOneAndDelete({userID});
    if (!deleted) {
        throw new NotFoundError("Reading Profile not Found");
    }
}
