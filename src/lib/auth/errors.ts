/** Kept free of Next.js imports so CLI scripts can share service code. */
export class AuthError extends Error {
  constructor(public status: 401 | 403, message = status === 401 ? "Authentication required" : "Forbidden") {
    super(message);
  }
}
