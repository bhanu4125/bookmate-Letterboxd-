import { STARTER_SHELF } from "@/lib/catalog/starterShelf";

export interface SeriesVolume {
  volumeNumber: number;
  workId: string;
  title: string;
  author: string;
  coverId: number | null;
  isMainEntry: boolean;
}

export interface BookSeries {
  slug: string;
  title: string;
  description: string;
  volumes: SeriesVolume[];
}

function shelfLookup(workId: string) {
  return STARTER_SHELF.find((b) => b.workId === workId);
}

export const SERIES_CATALOG: BookSeries[] = [
  {
    slug: "middle-earth",
    title: "Middle-earth Legendarium",
    description:
      "J.R.R. Tolkien's foundational epic fantasy sequence in recommended reading order.",
    volumes: [
      {
        volumeNumber: 0,
        workId: "OL27482W",
        title: shelfLookup("OL27482W")?.title ?? "The Hobbit",
        author: "J.R.R. Tolkien",
        coverId: shelfLookup("OL27482W")?.coverId ?? null,
        isMainEntry: true,
      },
      {
        volumeNumber: 1,
        workId: "OL27448W",
        title: shelfLookup("OL27448W")?.title ?? "The Lord of the Rings",
        author: "J.R.R. Tolkien",
        coverId: shelfLookup("OL27448W")?.coverId ?? null,
        isMainEntry: true,
      },
    ],
  },
  {
    slug: "dystopian-classics",
    title: "Mid-Century Dystopian Classics",
    description: "Essential twentieth-century speculative warnings.",
    volumes: [
      {
        volumeNumber: 1,
        workId: "OL64365W",
        title: shelfLookup("OL64365W")?.title ?? "Brave New World",
        author: "Aldous Huxley",
        coverId: shelfLookup("OL64365W")?.coverId ?? null,
        isMainEntry: true,
      },
      {
        volumeNumber: 2,
        workId: "OL1168083W",
        title: shelfLookup("OL1168083W")?.title ?? "1984",
        author: "George Orwell",
        coverId: shelfLookup("OL1168083W")?.coverId ?? null,
        isMainEntry: true,
      },
      {
        volumeNumber: 3,
        workId: "OL103123W",
        title: shelfLookup("OL103123W")?.title ?? "Fahrenheit 451",
        author: "Ray Bradbury",
        coverId: shelfLookup("OL103123W")?.coverId ?? null,
        isMainEntry: true,
      },
    ],
  },
];

export function getSeriesProgress(
  slug: string,
  readWorkIds: ReadonlySet<string> = new Set(),
  catalog: readonly BookSeries[] = SERIES_CATALOG,
): {
  series: BookSeries | null;
  volumes: (SeriesVolume & { read: boolean })[];
  readCount: number;
  completionPercent: number;
} {
  const normalized = slug.trim().toLowerCase();
  const series = catalog.find((s) => s.slug === normalized) ?? null;
  if (!series) {
    return { series: null, volumes: [], readCount: 0, completionPercent: 0 };
  }
  const ordered = [...series.volumes]
    .sort((a, b) => a.volumeNumber - b.volumeNumber)
    .map((vol) => ({ ...vol, read: readWorkIds.has(vol.workId) }));
  const readCount = ordered.filter((v) => v.read).length;
  const completionPercent =
    ordered.length > 0 ? Math.round((readCount / ordered.length) * 100) : 0;
  return { series, volumes: ordered, readCount, completionPercent };
}
