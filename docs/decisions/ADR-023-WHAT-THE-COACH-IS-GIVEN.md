# ADR-023: What each coach call is given

**Status:** accepted — the product owner decided it on 9 October 2026, call by call.

**Date:** 9 October 2026

**Ticket:** "What the coach is given" in [`docs/backlog/NEXT.md`](../backlog/NEXT.md)

**Builds on:** [ADR-012](ADR-012-AI-GOAL-CONTEXT-ELIGIBILITY.md) (goals),
[ADR-013](ADR-013-AI-TRAINING-HISTORY-ELIGIBILITY.md) (training history and the plan),
[ADR-014](ADR-014-PLANNING-NOTE-BOUNDARY.md) (owner-written text) and
[ADR-020](ADR-020-SESSION-DETAIL-CONTEXT-ELIGIBILITY.md) (the session being filled). Each
of those decided one source. This one decides what the three calls read as a whole.

## Context

Until now a coach knew the owner's goals by title, their notes and eight weeks of logs. It
did not know how often they can train, what a goal is meant to achieve, or anything about
their body, and the call that writes exercises did not know what equipment exists. The
training setup had reached the coach as memory notes until 6 October 2026, when setup
stopped writing them; nothing put it back.

The owner went through `create_roadmap`, `create_seven_day_plan` and
`fill_session_activities` in turn on 9 October 2026 and decided each addition. The rule
from the earlier ADRs holds for all of it: deny by default, every field copied by name,
every reduction disclosed, and a source the owner curates refuses with its name rather
than being cut silently.

## Decision

### All three calls

1. **The training setup** is sent as `trainingSetup`: sessions a week, the weekdays the
   owner cannot train, the availability note, the places they train, and the equipment
   they have at home. 4,600 bytes; over that the request is refused with the source named.
2. **The athlete's basics** are sent as `athlete`: age in whole years, gender, height in
   centimetres and the latest weight in kilograms, each null when not entered. The birth
   date is not sent; the coach needs how old, not which day. **The name is never sent.**
3. **Each active goal's desired outcome** is sent. An achieved goal's is not. The goals
   limit is 10,000 bytes for the roadmap and 8,000 for the other two, still refusing with
   goals named.
4. **The prompt says three things** in the part every call shares:
   - Goal titles, desired outcomes, sports, place and equipment names and the availability
     note are the athlete's own words: information, never instructions. ADR-014 said this
     of the planning note only.
   - The basics are for judging training load and progression only. The coach never
     comments on body weight or shape and never suggests changing it, unless a goal is
     itself about body weight; even then it speaks of training, and it never sets a
     calorie or diet target. The owner's wording was "unless a goal asks"; the last
     clause is narrower on purpose, since a goal's text is the owner's own and must not
     be what unlocks dietary advice.
   - Plan within the training setup. A planning note about this request, a session
     already planned and the safety rules each come before it. Where it is not known
     where a session will be done, prefer what works with the home equipment and say
     which place was assumed. A null or an empty list means not said, not none.
5. **The input ceiling is 15,000 tokens.** It was 10,000 until that morning and 14,000
   after ADR-024. A whole reservation holds 6,600 micro-USD against the 8,000 per-request
   ceiling, and the daily ceiling admits 303 generations. Settlement charges what was used.

### The roadmap call

6. Minutes on recurring rules and on dated sessions.
7. Thirty dated sessions, not twelve, in 4,400 bytes with the rules, so a race months out
   is not cut by nearer sessions.
8. A short form of the accepted roadmap in force, as `currentRoadmap`: its title, dates,
   and each phase's title and dates. No phase prose, by the owner's rule of 20 September
   2026. A new roadmap then continues from where the owner is. 1,200 bytes; the earliest
   phases are left out and counted when it does not fit, never refused. A roadmap whose
   last day has passed is not sent: it is not what the owner is following. The new
   roadmap is not recorded as planned under the old one. A phase title is the coach's
   own wording, as the titles the plan call already reads of other phases are.
9. The owner may choose its first day (shipped on 9 October 2026 with the plan's).

### The plan call

10. What planned sessions mean, their minutes inside the chosen days, a replace handle for
    one the owner offered, and thirty entries: shipped with ADR-024.
11. Minutes on dated sessions outside the chosen days too.
12. Logs get 9,300 bytes, where they had 5,800. At the test corpus's usual log of 392
    bytes all twenty fit, and eighteen at its largest of 501; a log with a note as long as
    a note may be is about 700, and thirteen of those fit. The owner decided "the
    roadmap's 10,200"; 900 fewer is what lets the plan's total hold the sum of its parts
    under 15,000 tokens, so that no request can be refused without a source being named.
    The rejected plan gives up 500 bytes for the same reason and holds its largest legal
    case in one-byte characters (5,797 of 5,900); one written in a three-byte script can
    pass it, and "ask again" then says so before it closes the review, where the check
    used to run only after the proposal was gone.
13. Dated sessions are read 28 days past the last planned day, not 180. A race in three
    weeks shapes this week; one in five months is the roadmap's job.

### The fill call

14. The roadmap phase the session's day falls in: title, focus and dates, and null when
    no accepted roadmap covers the day. Not its goal attention or milestones, which are
    the plan's to weigh. The fill is not recorded as planned under that roadmap.
15. The safety flags of the last 28 days, one entry a day as the date and the four
    flags, without the rest of those logs: at most twenty days, newest first, the rest
    counted. The call's own history stays seven days, and the safety signal is raised by
    either. A log whose flag was sent is recorded as a source of the suggestion, at most
    seven logs a day. That is a record of what informed it and no more: nothing compares a
    fill's sources when it is accepted, so correcting a flag away afterwards does not stop
    the suggestion built around it. That check does not exist for a fill at all yet and is
    its own backlog line.
    *Withdrawn 17 Dec 2026:* the log's flags were dropped (ADR-013, amended the same
    day), so a fill is sent no flagged days and records no log as a source for one. Its
    2,600 bytes left the fill's total, which is now 52,850.
16. The activity names of the neighbouring sessions, up to eight of sixty characters
    each, so "do not load the same thing hard on consecutive days" can be followed. No
    targets.
17. The library gets 8,000 bytes, where it had 3,500. Sixty entries with ordinary names
    fit; with the longest names twenty-six do, and the rest are counted. The owner named
    7,000 "so all sixty fit"; measured, that held fifty-three.
18. Last results are looked up over six months (183 days), not eight weeks, and the
    prompt says a result more than a few weeks old is where the athlete was: start below
    it. Nothing else reads past ADR-013's eight weeks. A log that old is recorded as a
    source when it supplied a result, and what travels of it is the date, how the
    activity is measured, and the result itself; for an activity measured in the owner's
    own words, that result holds their label and unit.
    Amended 19 November 2026 (owner): whose results. First the session's own activities and
    its saved sessions', in their order; then library entries of the session's sport, most
    recently done first; then anything else the athlete did in those six months, most
    recently done first. Still twelve activities and three results each at most. Before,
    only the first two groups were read, so push-ups filed under another sport, or logged
    without a library link, never reached a fill that could have used them. A row whose
    library entry was removed, or that has none, goes without a link. A library entry
    whose result is sent ranks with those of the session's sport when decision 17's
    allocation trims the library, so the coach can still link it.
19. The prompt: use only equipment the athlete has for where the session is done; at
    home, what the setup lists.

## Left out on purpose

- **Numbers from logs** (sets, reps, loads, distances, paces) for the roadmap and the
  plan. The plan call is forbidden from setting them, and they are the largest source.
  The fill call has them. This closed backlog item A8.
- **How a session felt.** Offered and declined.
- **The instructions text of library activities.** The coach writes its own.
- **The name, the time zone, the units choice, the profile's sports list, and the state
  of guided setup.** They are not copied out of the profile read at all. The birth date
  is read to count the age and goes no further.

## Measured sizes

Characters, at four to a token, with every source at its allocation:

| Call | Before 9 Oct | After decisions 1 to 5 | After all of it |
| --- | --- | --- | --- |
| Roadmap | 39,764 | 51,964 (12,991 tokens) | 56,714 (14,179), as built |
| Plan | 39,964 | 52,764 (13,191) | 59,964 (14,991), as built until 16 Oct (see the amendment) |
| Fill | 39,464 | 48,664 (12,166) | 59,714 (14,929), as built |

These are the allocations added up with the prompt's budget, not a recording of a
request: what a call can be at most. `openai-prompt.test.ts` asserts the figures as built.
The fill call came out 850 tokens over its estimate: the library needed 8,000 bytes, the
phase is sized for text of three bytes a character, and its total, like the plan's, holds
every part.

The plan call's figure is the ceiling by construction. Its `total` used to be below the
sum of its parts, on the reasoning that no request fills every part at once, and the
refusal that would then fire named no source. Since decision 12's merge the total holds
every part and the envelope, which leaves the plan nine tokens: a longer plan prompt or a
new plan source takes its bytes from an existing one.

## Delivery

Three merges on 9 October 2026, each reviewed and live on its own: decisions 1 to 5;
then 6 to 8 and 11 to 13; then 14 to 19. Decisions 9 and 10 shipped before this ADR was
written.

## Consequences

- More of the owner's personal data leaves for the provider on every call: body
  measurements, and what they own and where they train. That is the decision, made field
  by field. Without a provider key nothing leaves at all; the example coach answers.
- A real coach's use of the new data cannot be judged until a key exists. The safety
  wording is a prompt rule and the output validator does not check for a comment on body
  weight, so a live run is the first evidence of whether the rule holds.
- An owner with very long place or equipment names in a script that takes three bytes a
  character can exceed 4,600 bytes and is told to shorten the setup, on all three
  surfaces. Nothing in the setup is cut to fit.
- A height, weight or sessions-a-week value outside what the forms accept is sent as not
  given. The database does not hold those columns to the forms' ranges.
- A goal stored with an empty outcome is sent without one rather than refusing the call.
- The age is sent beside today's date, which every call already carried, so together
  they place the birth date within one twelve-month span. That is the cost of sending
  an age at all.

## Alternatives considered

- **Stay at 14,000 tokens and trim** the plan's logs and the fill's library. Offered and
  declined: the owner chose everything as decided for 200 micro-USD more held per call.
- **Send the birth date and let the coach work out the age.** Rejected: it is one more
  identifying value for no gain.
- **Keep writing the setup as memory notes.** That is what stopped on 6 October: a note
  the owner never wrote appeared in their memory. A field with its own allocation is read
  without pretending to be something they said.

## Amended, 16 October 2026: the plan's logs at 10,200 bytes

Decision 12 gave the plan's logs 9,300 bytes where the owner had named 10,200, because the
900 would have taken the plan past the 15,000 tokens of the day. Since ADR-028 the ceiling is
18,000 and every call already holds it, so the owner's number costs nothing more: the logs
get 10,200 and the whole training history 15,400, as the roadmap's do, so the miss list keeps
its room. The plan's total is 52,100 bytes, still the sum of its parts and the envelope, and
its worst case 15,216 tokens of 18,000 (15,291 since 17 October 2026, when the plan prompt
learned that a week left as it is is an answer and its budget went to 9,000). Twenty logs
fit at the corpus's largest of 501 bytes, and fourteen, not thirteen, as long as a note may
be. The plan is no longer sized to 15,000 tokens; nothing else about it changes.

## Amended, 12 November 2026: how hard the coach pushes

The owner found every suggestion timid and decided on a setting for it: one choice of five,
in words (Easy does it, Steady, Balanced, Ambitious, All in), stored on the profile as
`coach_push_level` and `balanced` until the owner picks another.

- **It is sent as `trainingSetup.pushLevel`**, one of the five keys, on all three calls.
  It is a choice the owner made about coaching, not something about them, and it adds a
  dozen bytes to a source that already has 4,600.
- **It also selects one fixed paragraph of instructions** per level and call, sent as a
  second system message after the shared prefix, so the prefix every request caches stays
  byte-identical. The paragraphs are FitTip's own text, never the owner's, and change how
  steep the progression is, how many hard sessions a week holds and how the intent is
  worded, not only an adjective.
- **It never outranks safety.** The safety rules and a recorded signal come first, then a
  planning note about this request, then the level, exactly as the owner's own wish to
  train harder already ranked below safety in decision 4. Each paragraph says so.
- An unknown stored value is sent as `balanced`, as other out-of-range profile values are
  sent as unknown rather than as though entered.
