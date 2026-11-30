function zonedParts(date, timezone) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  return Object.fromEntries(parts.map(({ type, value }) => [type, value]));
}

function localDateTimeToUtc(date, time, timezone) {
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const wanted = Date.UTC(year, month - 1, day, hour, minute);
  let result = new Date(wanted);

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const parts = zonedParts(result, timezone);
    const represented = Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour),
      Number(parts.minute),
    );
    result = new Date(result.getTime() + wanted - represented);
  }

  const resolved = zonedParts(result, timezone);
  if (
    Number(resolved.year) !== year ||
    Number(resolved.month) !== month ||
    Number(resolved.day) !== day ||
    Number(resolved.hour) !== hour ||
    Number(resolved.minute) !== minute
  ) {
    throw Object.assign(new Error("That local time does not exist in this timezone."), { statusCode: 400 });
  }
  return result;
}

module.exports = { localDateTimeToUtc, zonedParts };
