/** Shared by the API route and the request textarea; they must always agree. */
export const MAX_REQUEST_LENGTH = 20_000;

/** Capped per browser project and per server-side response list. */
export const MAX_RESPONSES = 25;

/** Client note length, shared by the API, the reply link and the draft merge. */
export const MAX_NOTE_LENGTH = 4_000;
