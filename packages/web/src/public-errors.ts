const PUBLIC = new Set([
  "Each name must be 200 characters or fewer.",
  "You can add up to 200 names.",
  "Add at least one name.",
  "Paste at least one name to replace the list.",
  "The names changed while the winner was being drawn, so the winner was not removed.",
  "Each prize must be 200 characters or fewer.",
  "You can add up to 200 prizes.",
  "This raffle could not be continued. Start a new raffle and try again.",
  "Each list item must be 200 characters or fewer.",
  "You can add up to 200 list items.",
  "Add at least one list item.",
  "The lowest number must be less than or equal to the highest number.",
  "Enter whole numbers for the lowest and highest numbers.",
  "Enter a whole number of dice from 1 to 100.",
  "Enter 2 or more sides on each die.",
  "This browser cannot create a secure random result.",
  "Could not get a result. Check the form and try again.",
]);

const MAP: Record<string, string> = {
  "each ticket must be at most 200 characters":
    "Each name must be 200 characters or fewer.",
  "raffle cannot exceed 200 tickets": "You can add up to 200 names.",
  "raffle must not be empty": "Add at least one name.",
  "list must not be empty": "Add at least one list item.",
  "items must contain 1 to 200 entries": "You can add up to 200 list items.",
  "tickets must contain 1 to 200 entries": "You can add up to 200 names.",
  "items cannot exceed 200 entries": "You can add up to 200 list items.",
  "tickets cannot exceed 200 entries": "You can add up to 200 names.",
  "prizes cannot exceed 200 entries": "You can add up to 200 prizes.",
  "raffle session cannot be continued":
    "This raffle could not be continued. Start a new raffle and try again.",
  "previous session check code is invalid":
    "This raffle could not be continued. Start a new raffle and try again.",
  "each entry must be at most 200 characters":
    "Each list item must be 200 characters or fewer.",
  "min must be <= max":
    "The lowest number must be less than or equal to the highest number.",
  "min and max must be numbers":
    "Enter whole numbers for the lowest and highest numbers.",
  "min must be a safe integer":
    "Enter whole numbers for the lowest and highest numbers.",
  "max must be a safe integer":
    "Enter whole numbers for the lowest and highest numbers.",
  "count and sides must be numbers": "Enter a whole number of dice from 1 to 100.",
  "dice count must be an integer from 1 to 100":
    "Enter a whole number of dice from 1 to 100.",
  "dice sides must be an integer >= 2": "Enter 2 or more sides on each die.",
  "Web Crypto is unavailable in this browser. randyrand cannot fall back to insecure randomness.":
    "This browser cannot create a secure random result.",
  "Web Crypto is unavailable. randyrand will not use insecure Math.random().":
    "This browser cannot create a secure random result.",
};

export function toPublicError(message: string): string {
  if (PUBLIC.has(message)) return message;
  return MAP[message] ?? "Could not get a result. Check the form and try again.";
}