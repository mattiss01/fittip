# ADR-044: The iPhone app asks FitTip's server

**Status:** accepted. The product owner decided it on 23 December 2026.

**Builds on:** [ADR-003](ADR-003-PUBLIC-EMAIL-PASSWORD-AUTH.md) (accounts and passwords),
[ADR-039](ADR-039-DELETING-AN-ACCOUNT.md) and [ADR-043](ADR-043-A-FRIENDS-BETA.md) (who is
admitted, and consent before every write).

## Context

FitTip is being rebuilt as an iPhone app in a repository of its own. It needs the person's
plan and logs. It could ask Supabase directly, where Row Level Security already keeps people
apart, or FitTip's server. The rules for plans, logs, consent and the coach live in the
server; asking Supabase would mean writing them a second time in the app.

## Decision

1. **The app talks to FitTip's server only** (owner's choice), at addresses under `/api/v1`.
   It holds no Supabase address or key.
2. **It signs in with a token, not a cookie.** `POST /api/v1/session` takes the email and
   password and answers with Supabase's own session. The app sends the access token in the
   `Authorization` header and renews it at `/api/v1/session/refresh`. These addresses never
   read or set a cookie, so a website cannot make a signed-in browser act through them.
3. **The checks are the website's.** The token is verified on every request, the person must
   be admitted (`FITTIP_ALLOWED_USER_IDS`), the database sees them under Row Level Security,
   nothing is shown or written before the Terms and the health consent stand, and a wrong
   password and an account that is not admitted get the same answer.
4. **On the phone** the refresh token is kept in the Keychain, readable only while the phone
   is unlocked and never part of a backup. The access token is kept in memory, the password
   nowhere.
5. **Signing out of the app ends that phone's session only.** The website stays signed in.
6. **A log is written by the website's own code.** `POST /api/v1/log` takes the same fields
   as the website's form and both run `save-log.ts`, so a log means the same wherever it was
   typed. Each save has an id the app makes up. When no answer came back, the app sends the
   same log again under the same id, and `apply_completion_change_once` answers with the log
   the first try wrote; `completion_saves` remembers which save wrote which log, and holds no
   training. So a log is written once, also when two tries run at the same time.

## Consequences

- A shipped app cannot be updated at once, so `/api/v1` has to keep answering older versions
  of the app. A change they could not read needs a new version of the address.
- As on the website (ADR-042), an access token that was already issued works until it expires,
  an hour at most, after its session has ended.
- Supabase limits sign-in attempts by the address they come from, which for the app is
  FitTip's server, as it already is for the website.
- The app has no sign-up, password reset or guided setup yet; it points to the website.
