const dateFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

function photoDate(takenAt) {
  if (typeof takenAt !== "string" || !/^\d{4}-\d{2}-\d{2}(?:$|T)/.test(takenAt)) return null;
  const date = new Date(`${takenAt.slice(0, 10)}T00:00:00Z`);
  return Number.isNaN(date.valueOf()) ? null : date;
}

/** The API's `{ card, photos }` as the balloons want it. The title and greeting are the ones set in the app. */
export function createProject({ card, photos, reactions = [], recipient = null }, { sample = false, historyKey } = {}) {
  return {
    title: card.title,
    greeting: card.greeting,
    signature: card.signature ?? "",
    year: card.year,
    sample,
    historyKey,
    reactions,
    recipient,
    card: { front: card.cardFront?.url ?? null, back: card.cardBack?.url ?? null },
    photos: photos.map((photo) => {
      const date = photoDate(photo.takenAt);
      return { ...photo, month: date ? date.getUTCMonth() : null, dateLabel: date ? dateFormat.format(date) : "" };
    }),
  };
}
