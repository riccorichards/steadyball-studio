/** The app's API client, without a server: the Studio's test never calls it. */
export class ApiCallError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
  }
}

export const api = {
  submitAttempt: (): Promise<never> => Promise.reject(new ApiCallError("generic", "The Studio's test plays in preview mode")),
};
