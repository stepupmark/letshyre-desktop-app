# Anti-slop audit: renderer

Scope: every `.tsx`, `.ts` and `.css` file under `src/renderer`, checked against the anti-slop matrix (S1–S15). There is no `.ux-profile.md` yet, so only the default bans apply.

## Result

The app is mostly clean. There are no gradients, gradient text, glows, coloured shadows, blob backgrounds, cartoon art or decorative icons in inputs. Radii come from one token (`--radius` 0.75rem), and depth comes from borders. Four things need fixing; one of them is on the main signed-in path.

## Findings

| #   | Where                                                  | Pattern                                                   | Severity                                  | Fix                                                                                                                                                                            |
| --- | ------------------------------------------------------ | --------------------------------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | `features/account/components/AccountShell.tsx:22`      | Frosted sticky header: `bg-card/95 backdrop-blur` (S3/S4) | Must fix: it's on the main signed-in path | Use `bg-card` and drop `backdrop-blur`. The `border-b` stays.                                                                                                                  |
| 2   | `features/interview/components/ScoreScreen.tsx:38,47`  | Pastel pills for Correct, Incorrect and Not answered (S8) | Fix                                       | Use an icon plus coloured text with no fill, matching `Answers.tsx` (`Check`/`X` in `text-band-strong`/`text-band-low`). "Not answered" becomes plain `text-muted-foreground`. |
| 3   | `features/interview/components/InterviewScreen.tsx:59` | "Practice" in an accent pill (S8)                         | Fix                                       | Plain `text-sm font-medium text-primary` next to the question count. It still reads as a mode, without the decoration.                                                         |
| 4   | `features/interview/components/QuestionPanel.tsx:136`  | Question type in a tinted `bg-primary/10` chip (S8, mild) | Fix                                       | `text-xs font-medium text-muted-foreground`, the same as other static metadata.                                                                                                |
| 5   | `features/account/components/Answers.tsx:164`          | Question type in an outlined chip (S8, mild)              | Optional                                  | Plain muted text, so it matches #4. Keep it if the column alignment needs the box.                                                                                             |

## Checked and fine (keep as is)

- **Dialog** (`components/ui/dialog.tsx`): opaque card, 1px border, `bg-black/40` scrim, no blur. `shadow-lg` is soft (alpha around 0.1) and sits on a border, so it doesn't stack depth effects.
- **Question loading overlay** (`QuestionPanel.tsx:127`): `bg-card/70` with no blur, and only while the next question loads.
- **Pre-start loader** (`PreStartScreen.tsx:61`): a full-page spinner, but it's a short boot step with a heading, a reason and Cancel. That's the allowed exception, not an empty state.
- **Inputs**: label and field only. The password field's show/hide button is a functional icon.
- **Round shapes that carry meaning**: the play button, attempt dots, step numbers, the meter tracks and the question number disc are all interactive or data, not decoration.
- **Empty and error states** (`PageState.tsx`, the score card list): text with an action, no illustrations.
- **Motion**: one entrance (`scale-sweep`), with reduced motion handled globally in `app.css`.

## Implementation plan

One small commit with no behaviour change, about 30 minutes.

1. `AccountShell.tsx`: change the header class to `sticky top-0 z-20 border-b bg-card`.
2. `ScoreScreen.tsx` `ResultBadge`:
   - answered: `inline-flex items-center gap-1.5 text-sm font-medium` with `text-band-strong` + `Check`, or `text-band-low` + `X`.
   - not answered: `text-sm text-muted-foreground`.
   - Drop `CircleCheck`/`CircleAlert` for `Check`/`X` to match the score card detail page.
3. `InterviewScreen.tsx`: change the practice label to `text-sm font-medium text-primary`.
4. `QuestionPanel.tsx`: change the type label to `text-xs font-medium text-muted-foreground`.
5. Optional: `Answers.tsx:164`, the same as step 4.

Checks:

- `pnpm typecheck` and `pnpm exec oxlint --deny-warnings`.
- `pnpm exec react-router build`, then `pnpm test:e2e -g "practice"`. That covers the interview header, the question panel and the score screen. It takes over the PC, so it needs your go-ahead.
- A visual check of the signed-in header while scrolling the score card list. Nothing should show through.

## Later, outside this audit

Write `.ux-profile.md` (setup was stopped part way through). The answers so far: Stripe as the aesthetic, then the defaults: the standard ban list, WCAG 2.1 AA, a warm voice, and Lucide as the icon library. Once it exists, future UI work and `ux-audit` have something to check against.
