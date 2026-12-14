/**
 * Curated starter shelf offered during onboarding.
 *
 * Every entry carries a real Open Library `workId` and cover id, so a pin
 * made here resolves to a proper book page once the catalog lands. Members
 * can re-pick favourites later from any book page.
 */

export interface ShelfBook {
  workId: string;
  title: string;
  author: string;
  coverId: number | null;
}

/** Most books a member may pin to their profile. */
export const MAX_FAVORITE_BOOKS = 4;

/** How many search hits the picker shows at once. */
export const SHELF_SEARCH_LIMIT = 8;

export const STARTER_SHELF: ShelfBook[] = [
  { workId: "OL893414W", title: "Dune", author: "Frank Herbert", coverId: 11481354 },
  { workId: "OL1168083W", title: "1984", author: "George Orwell", coverId: 9267242 },
  { workId: "OL66554W", title: "Pride and Prejudice", author: "Jane Austen", coverId: 14348537 },
  { workId: "OL27482W", title: "The Hobbit", author: "J.R.R. Tolkien", coverId: 14627509 },
  { workId: "OL3140822W", title: "To Kill a Mockingbird", author: "Harper Lee", coverId: 14351077 },
  { workId: "OL64365W", title: "Brave New World", author: "Aldous Huxley", coverId: 8231823 },
  { workId: "OL468431W", title: "The Great Gatsby", author: "F. Scott Fitzgerald", coverId: 10590366 },
  { workId: "OL82563W", title: "Harry Potter and the Philosopher's Stone", author: "J. K. Rowling", coverId: 15155833 },
  { workId: "OL27448W", title: "The Lord of the Rings", author: "J.R.R. Tolkien", coverId: 14625765 },
  { workId: "OL103123W", title: "Fahrenheit 451", author: "Ray Bradbury", coverId: 12993656 },
  { workId: "OL1095427W", title: "Jane Eyre", author: "Charlotte Brontë", coverId: 8235363 },
  { workId: "OL1168007W", title: "Animal Farm", author: "George Orwell", coverId: 11261770 },
  { workId: "OL5735363W", title: "The Hunger Games", author: "Suzanne Collins", coverId: 12646537 },
  { workId: "OL16239762W", title: "Gone Girl", author: "Gillian Flynn", coverId: 8368314 },
  { workId: "OL102749W", title: "Moby-Dick", author: "Herman Melville", coverId: 10544254 },
  { workId: "OL45018229W", title: "Crime and Punishment", author: "Fyodor Dostoevsky", coverId: 15183762 },
  { workId: "OL8479867W", title: "The Name of the Wind", author: "Patrick Rothfuss", coverId: 11480483 },
  { workId: "OL16509148W", title: "The Song of Achilles", author: "Madeline Miller", coverId: 7098465 },
  { workId: "OL18139176W", title: "Educated", author: "Tara Westover", coverId: 8314077 },
  { workId: "OL20965973W", title: "The Midnight Library", author: "Matt Haig", coverId: 10313767 },
  { workId: "OL21745884W", title: "Project Hail Mary", author: "Andy Weir", coverId: 11200092 },
  { workId: "OL19096402W", title: "The Silent Patient", author: "Alex Michaelides", coverId: 9407338 },
  { workId: "OL18766691W", title: "Where the Crawdads Sing", author: "Delia Owens", coverId: 8362947 },
];

/**
 * Case-insensitive filter over the shelf by title or author.
 *
 * An empty query returns the whole shelf so the picker is never blank;
 * `limit` only bounds an actual search so results stay scannable.
 */
export function searchStarterShelf(
  query: string,
  limit: number = SHELF_SEARCH_LIMIT,
): ShelfBook[] {
  const needle = query.trim().toLowerCase();
  if (needle === "") {
    return [...STARTER_SHELF];
  }

  return STARTER_SHELF.filter(
    (book) =>
      book.title.toLowerCase().includes(needle) ||
      book.author.toLowerCase().includes(needle),
  ).slice(0, limit);
}
