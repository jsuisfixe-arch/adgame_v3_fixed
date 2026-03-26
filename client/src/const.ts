// Generate login URL at runtime so redirect URI reflects the current origin.
// Note: COOKIE_NAME and ONE_YEAR_MS are available from "@shared/const" directly.
export const getLoginUrl = () => "/login";
