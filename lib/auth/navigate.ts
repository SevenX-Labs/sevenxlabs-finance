/**
 * Full page load, on purpose: after signing in or out, nothing the previous
 * session loaded may stay in memory or in the router cache.
 */
export function hardNavigate(path: "/" | "/auth/login"): void {
  window.location.assign(path);
}
