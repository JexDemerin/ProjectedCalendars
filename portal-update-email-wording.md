# For the portal chat: "An update has been made" email: say what changed

In `reports-email` (`buildUpdate`), the email only says "an open shift just changed" and tags the child **NEW**. Staff can't tell what happened. Please make each change say what it was, in plain words.

## 1. Track more in the snapshot
Add each child's **address** and **labels** to `snapshot()`, next to the blocks. Then `marksFor()` can tell:

| Change | When |
|---|---|
| **Added** | The child wasn't in the last report's snapshot |
| **Labeled X** | A label is on now that wasn't before (e.g. Active, Need replacement CG). This also covers today's "became active". |
| **Label removed** | A label that was there is gone (e.g. Recruitment/need to hire cg) |
| **Address updated** | The address text changed |
| **Schedule changed** | A block's schedule changed (today's check) |
| **Now Urgent / Now Exclusive / Open to all** | A block's kind changed |
| **Shift added / Shift closed** | A block appeared, or one that was there is gone (child still listed) |

Send the update email when any of these happen, not only added / schedule / active.

## 2. A sentence under each child's name, and matching tags
Under the name, one line per change:
- "**Malachai White was added to the open shifts.**"
- "**Address updated.** Was: 123 Old St, Fremont."
- "**Labeled Active.**" / "**Labeled Need replacement CG.**" / "**No longer labeled Recruitment/need to hire cg.**"
- "**Schedule changed.**" (keep today's red highlight and "Was:" line)
- "**Now Urgent.**" / "**Now Exclusive.**" / "**Now open to all.**"

Tags next to the name, replacing **NEW**: `ADDED TO OPEN SHIFTS`, `ADDRESS UPDATED`, `LABELED ACTIVE` (or `NEW LABEL` for others), `SCHEDULE CHANGED`, `NOW URGENT`. Keep the colors you have: blue for added, green for active, red for changed.

## 3. The opening line and subject
- **One change:** "Hi Team, Malachai White was added to the open shifts."
- **One child, several changes:** "Hi Team, Malachai White's address was updated and they were labeled Active."
- **Several children:** "Hi Team, 3 open shifts changed:" then a short list ("Malachai White: added to the open shifts", "Kalani Ortiz: address updated", "Ayan Patel: labeled Active").
- **Subject:** "Update: Malachai White added to open shifts". For several: "Update: 3 changes · Malachai White, Kalani Ortiz +1".
- Move "The full list comes in the next 7:45 AM report." to the footer.

## 4. The plain-text version
Same sentences in `textFor()`. For example: `Malachai White (Fremont): added to the open shifts.`

When it's done, send a test (`?kind=update&test=1`) with one of each change if you can.
