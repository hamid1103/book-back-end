import {isValidObjectId} from "mongoose";
import {Book, MaterialType} from "../Model/Book";
import BadRequestError from "../Types/Errors/BadRequestError";
import NotFoundError from "../Types/Errors/NotFoundError";

export interface BookFilter {
    title?: string;
    author?: string;
    genre?: string[];
    tags?: string[];
    readingLevel?: string[];
    materialType?: MaterialType[];
}

//Escape user input so it is matched literally inside a RegExp
function escapeRegex(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

//title and author match case-insensitively on a substring, the array filters match any of the given values
export async function findBooks(page: number, limit: number, {title, author, genre, tags, readingLevel, materialType}: BookFilter) {
    const filter: Record<string, unknown> = {};
    if (title) filter.title = {$regex: escapeRegex(title), $options: 'i'};
    if (author) filter.author = {$regex: escapeRegex(author), $options: 'i'};
    if (genre?.length) filter.genre = {$in: genre};
    if (tags?.length) filter.tags = {$in: tags};
    if (readingLevel?.length) filter.readingLevel = {$in: readingLevel};
    if (materialType?.length) filter.materialType = {$in: materialType};

    const books = await Book.find(filter)
        .skip((page - 1) * limit)
        .limit(limit).exec();
    const total = await Book.countDocuments(filter);

    return {meta: {total, page, limit}, books};
}

//Every genre used by at least one book, sorted alphabetically
export async function getGenres(): Promise<string[]> {
    //distinct flattens the tags arrays and can be answered from the tags index
    const tags = await Book.distinct("tags");
    //Books with a null/missing tag make distinct return a null entry somewhere in the array, so drop anything that isn't a string
    const genres = tags.filter((tag): tag is string => typeof tag === "string");
    return genres.sort((a, b) => a.localeCompare(b));
}

export async function getBookById(bookId: string) {
    const book = await Book.findById(bookId);
    if (!book) {
        throw new NotFoundError("Book does not exist");
    }
    return book;
}

//Throws a 400 for a malformed id and a 404 for an id that isn't in the catalogue
export async function assertBookExists(bookId: string): Promise<void> {
    if (!isValidObjectId(bookId)) {
        throw new BadRequestError("Invalid book id");
    }
    if (!(await Book.exists({_id: bookId}))) {
        throw new NotFoundError("Book does not exist");
    }
}
