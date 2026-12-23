// Helpers for dates and times that belong to a centre.
//
// The backend sends either a plain date ("2026-12-19") or a time that carries
// the centre's own offset ("2026-12-19T10:30:00+11:00"). `new Date(value)`
// moves both to the viewer's timezone, which can show the wrong day: a plain
// date is read as midnight UTC, so anywhere in America it becomes the day
// before. These helpers show what the clock at the centre showed.

const PARTS = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/;

const wallClock = (value) => {
  const match = PARTS.exec(String(value || ""));
  if (!match) return null;
  const [, year, month, day, hour, minute] = match;
  return {
    date: new Date(year, month - 1, day, hour || 0, minute || 0),
    hasTime: hour !== undefined,
  };
};

// "2026-12-19T10:30:00+11:00" -> "2026-12-19"
export const centreDateOnly = (value) => String(value || "").slice(0, 10);

export const formatCentreDate = (value, locale, options) => {
  const parsed = wallClock(value);
  return parsed ? parsed.date.toLocaleDateString(locale, options) : "";
};

// Leaves the time out when the backend sent only a date.
export const formatCentreDateTime = (value, locale = "en-AU") => {
  const parsed = wallClock(value);
  if (!parsed) return "";
  return parsed.date.toLocaleString(locale, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(parsed.hasTime && { hour: "2-digit", minute: "2-digit" }),
  });
};
