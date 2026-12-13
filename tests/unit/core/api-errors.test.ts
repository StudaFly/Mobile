import { AxiosError, AxiosHeaders } from 'axios';
import { getApiErrorCode, getApiErrorMessage, getApiErrorStatus } from '../../../src/core/api/errors';

function axiosError(data?: unknown, status = 400) {
  const config = { headers: new AxiosHeaders() };
  const response =
    data === undefined ? undefined : { data, status, statusText: '', headers: {}, config };
  return new AxiosError('fail', 'ERR', config, null, response);
}

describe('api errors', () => {
  it('reads the backend error envelope', () => {
    const err = axiosError({ error: { code: 'CONFLICT', message: 'An account with this email already exists' } }, 409);
    expect(getApiErrorMessage(err)).toBe('An account with this email already exists');
    expect(getApiErrorStatus(err)).toBe(409);
  });

  it('reads the backend error code', () => {
    expect(getApiErrorCode(axiosError({ error: { code: 'OAUTH_EMAIL_NOT_VERIFIED', message: 'x' } }, 401))).toBe(
      'OAUTH_EMAIL_NOT_VERIFIED',
    );
    expect(getApiErrorCode(axiosError({}))).toBeUndefined();
    expect(getApiErrorCode(axiosError())).toBeUndefined();
    expect(getApiErrorCode(new Error('plain'))).toBeUndefined();
  });

  it('reports network errors', () => {
    expect(getApiErrorMessage(axiosError())).toMatch(/joindre le serveur/);
  });

  it('keeps messages of plain errors (client-side validation)', () => {
    expect(getApiErrorMessage(new Error('Destination "Paris" introuvable.'))).toBe('Destination "Paris" introuvable.');
  });

  it('falls back otherwise', () => {
    expect(getApiErrorMessage(axiosError({}), 'Oups')).toBe('Oups');
    expect(getApiErrorMessage('boom', 'Oups')).toBe('Oups');
  });
});
