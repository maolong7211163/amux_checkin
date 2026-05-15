# Auto Scripts

Daily AMUX check-in through GitHub Actions.

## Schedule

The workflow runs at `22:00 UTC`, which is `06:00 Asia/Shanghai`.

GitHub scheduled workflows can be delayed by platform load, so this is the closest GitHub Actions can get to a 06:00 run.

## GitHub setup

1. Push this repository to GitHub.
2. Open the repository on GitHub.
3. Go to `Settings` -> `Secrets and variables` -> `Actions` -> `New repository secret`.
4. Choose one config mode:

### Mode A: multi-account (recommended)

Set `AMUX_ACCOUNTS_JSON` as a JSON array. Example:

```json
[
  {
    "name": "main",
    "userId": "user_id_1",
    "accessToken": "token_1"
  },
  {
    "name": "backup",
    "userId": "user_id_2",
    "cookie": "session=xxxx"
  }
]
```

Rules:
- Each account must include `userId`.
- Each account must include one auth value: `accessToken` or `cookie`.
- `name` is optional and only used for logs.

### Mode B: legacy single-account (still supported)

Set these secrets:
- `AMUX_USER_ID`: your AMUX user id.
- `AMUX_ACCESS_TOKEN`: your AMUX access token, without the `Bearer ` prefix.
- `AMUX_COOKIE`: your AMUX session cookie, for example `session=...`.
- You only need one auth secret: `AMUX_ACCESS_TOKEN` or `AMUX_COOKIE`.

### Optional: random delay between accounts

- `AMUX_DELAY_MIN_MS`: minimum delay in milliseconds, default `3000`.
- `AMUX_DELAY_MAX_MS`: maximum delay in milliseconds, default `15000`.
- The script waits a random time in `[min, max]` before each account after the first one.

5. Open `Actions` -> `AMUX Check-in` -> `Run workflow` to test it once manually.

## Finding auth

Do not commit tokens or cookies, and do not paste them into chat.

Try these places in your logged-in browser:

1. Open DevTools on `amux.ai`.
2. In `Network`, enable `Preserve log`, refresh the page, and filter by `Fetch/XHR`.
3. Click requests to `api.amux.ai`, then check `Request Headers`.
4. If there is no `Authorization` header, open `Application`:
   - `Local storage` -> search for `token`, `access_token`, `auth`, `jwt`.
   - `Session storage` -> search for the same keywords.
   - `Cookies` for `amux.ai` and `api.amux.ai` -> look for session/auth cookies.
5. If the login response only returns `Set-Cookie`, use the `session=...` value as the `AMUX_COOKIE` secret or account `cookie` field.

For cookie values, save only cookie name and value:

```text
session=...
```

Do not include `Path`, `Expires`, `Max-Age`, `HttpOnly`, or `SameSite`.

Session cookies expire. If check-in starts returning `401` or `403`, sign in again and replace the cookie value.
