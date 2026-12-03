import {
  parseBasicAuthHeader,
  verifyBasicAuthCredentials,
} from './hdfc-webhook-basic-auth.util';

describe('hdfc-webhook-basic-auth.util', () => {
  it('parses basic auth header', () => {
    const token = Buffer.from('hdfc_user:secretPass', 'utf8').toString(
      'base64',
    );

    expect(parseBasicAuthHeader(`Basic ${token}`)).toEqual({
      username: 'hdfc_user',
      password: 'secretPass',
    });
  });

  it('verifies credentials with constant-time comparison', () => {
    expect(
      verifyBasicAuthCredentials({
        providedUsername: 'hdfc_user',
        providedPassword: 'secretPass',
        expectedUsername: 'hdfc_user',
        expectedPassword: 'secretPass',
      }),
    ).toBe(true);

    expect(
      verifyBasicAuthCredentials({
        providedUsername: 'hdfc_user',
        providedPassword: 'wrong',
        expectedUsername: 'hdfc_user',
        expectedPassword: 'secretPass',
      }),
    ).toBe(false);
  });
});