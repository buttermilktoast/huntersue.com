const dateFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

function photoDate(takenAt) {
  if (typeof takenAt !== "string" || !/^\d{4}-\d{2}-\d{2}(?:$|T)/.test(takenAt)) return null;
  const date = new Date(`${takenAt.slice(0, 10)}T00:00:00Z`);
  return Number.isNaN(date.valueOf()) ? null : date;
}

/** The API's `{ card, photos }` as the cards want it. The page's own words are in index.html. */
export function createProject({ card, photos }, { historyKey } = {}) {
  return {
    year: card.year,
    historyKey,
    photos: photos.map((photo) => {
      const date = photoDate(photo.takenAt);
      return { ...photo, dateLabel: date ? dateFormat.format(date) : "" };
    }),
  };
}
