import axios from 'axios';

interface ApiErrorBody {
  error?: {
    code?: string;
    message?: string;
  };
}

/** Machine-readable code of a backend error ({"error": {"code"}}), e.g. "OAUTH_EMAIL_NOT_VERIFIED". */
export function getApiErrorCode(err: unknown): string | undefined {
  return axios.isAxiosError<ApiErrorBody>(err) ? err.response?.data?.error?.code : undefined;
}

export function getApiErrorStatus(err: unknown): number | undefined {
  return axios.isAxiosError(err) ? err.response?.status : undefined;
}

export function getApiErrorMessage(err: unknown, fallback = 'Une erreur est survenue. Réessaie.'): string {
  if (axios.isAxiosError<ApiErrorBody>(err)) {
    if (!err.response) return 'Impossible de joindre le serveur. Vérifie ta connexion.';
    return err.response.data?.error?.message ?? fallback;
  }
  return err instanceof Error && err.message ? err.message : fallback;
}

/** No answer at all (offline, timeout, unreachable server), as opposed to an HTTP error. */
export function isNetworkError(err: unknown): boolean {
  return axios.isAxiosError(err) && !err.response;
}
