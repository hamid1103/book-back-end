import {isValidObjectId} from "mongoose";
import {readingList, ReadingStatus} from "../Model/ReadingList";
import BadRequestError from "../Types/Errors/BadRequestError";
import {assertBookExists} from "./BookService";

type ReadingListDocument = InstanceType<typeof readingList>;

//Shared response builder so every route returns the same shape, including a status for every book
export async function toResponse(list: ReadingListDocument, onlyId?: boolean) {
    const bookIds = list.book.map(id => id.toString());
    const status: Record<string, string> = {};
    for (const id of bookIds) {
        status[id] = list.status?.get(id) ?? ReadingStatus.NotRead;
    }
    if (onlyId) {
        //ObjectIds have to be turned into strings, otherwise the serializer matches them against Book#
        return {...list.toObject(), book: bookIds, status};
    }
    await list.populate('book');
    return {...list.toObject(), status};
}

//Returns the user's reading list, creating an empty one if they don't have one yet
export async function getOrCreateReadingList(userID: number, onlyId?: boolean) {
    let list = await readingList.findOne({userID});
    if (!list) {
        list = new readingList({userID});
        await list.save();
    }
    return toResponse(list, onlyId);
}

//Returns the user's reading list without creating one, an unsaved empty list is returned instead
export async function getReadingList(userID: number, onlyId?: boolean) {
    const list = await readingList.findOne({userID}) ?? new readingList({userID});
    return toResponse(list, onlyId);
}

//Replaces every book on the list
export async function replaceBooks(userID: number, bookIds: string[]) {
    const list = await readingList.findOne({userID}) ?? new readingList({userID});
    list.set('book', bookIds);
    //Drop the statuses of books that are no longer on the list
    list.status?.forEach((_, id) => {
        if (!bookIds.includes(id)) list.status!.delete(id);
    });
    await list.save();
    return toResponse(list);
}

export async function addBook(userID: number, bookId: string, onlyId?: boolean) {
    await assertBookExists(bookId);
    //$addToSet skips duplicates, upsert creates the ReadingList if the user doesn't have one yet
    const list = await readingList.findOneAndUpdate(
        {userID},
        {$addToSet: {book: bookId}},
        {new: true, upsert: true}
    );
    //upsert + new guarantees a document
    return toResponse(list!, onlyId);
}

export async function removeBook(userID: number, bookId: string, onlyId?: boolean) {
    if (!isValidObjectId(bookId)) {
        throw new BadRequestError("Invalid book id");
    }
    //$pull removes the id if present, upsert creates an empty ReadingList if the user doesn't have one yet
    const list = await readingList.findOneAndUpdate(
        {userID},
        {$pull: {book: bookId}, $unset: {[`status.${bookId}`]: ""}},
        {new: true, upsert: true}
    );
    //upsert + new guarantees a document
    return toResponse(list!, onlyId);
}

//Also puts the book on the list if it isn't on it yet
export async function setStatus(userID: number, bookId: string, status: ReadingStatus, onlyId?: boolean) {
    await assertBookExists(bookId);
    //$addToSet puts the book on the list if needed, upsert creates the ReadingList if the user doesn't have one yet
    const list = await readingList.findOneAndUpdate(
        {userID},
        {$addToSet: {book: bookId}, $set: {[`status.${bookId}`]: status}},
        {new: true, upsert: true}
    );
    //upsert + new guarantees a document
    return toResponse(list!, onlyId);
}
