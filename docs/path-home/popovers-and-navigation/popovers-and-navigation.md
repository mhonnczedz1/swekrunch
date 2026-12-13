# Popovers and navigation

Part of **Path home**. Building popovers, the Resume bar, the desktop nav and side panel, and the phone tabs. Approved design: `07-path.html`. The routes are owned by `foundation/app-shell`; this doc covers the path home's navigation UI.

## Spec

### Popovers (tap any building)

| State | Shows | Action |
| --- | --- | --- |
| Not started | what the lesson covers | Start (and the unit's diagnostic, if the unit isn't fully built) |
| In progress | step N of M, "Your place is saved." | Resume |
| Built | level N, next review date | Practice |
| Due | level N, "Due for review" | Review now |

- The approved mockup also has Up soon and Locked states. Those are dropped, because nothing is locked. The updated mockup for the More tab removes them as well.
- The island with an open popover is raised above its neighbors.
- Scrolling more than 40px closes it. Esc and tapping outside close it. Focus moves into it without scrolling, and returns to the building when it closes.

### Phone

- **Resume bar** above the tabs: "Resume · step 6 of 9", the lesson title, and Go. It is hidden when nothing is in progress, and shows the next lesson instead. **(my call)**
- **Tabs:** Path, Courses, Review (with the due count), Mock, and a fifth tab.
  - The approved mockup has FAQ as the fifth tab. The cheat sheet, stories, settings, and account also need a home on phones, so the plan is to make the fifth tab **More** (Test yourself, Progress, FAQ, Cheat sheet, Stories, Settings, Account).
  - This changes the approved mockup, so it needs an updated mockup and approval first. **(my call)**
- **Header:** the streak and the light and dark toggle.
- **Daily quiz card** at the top of the path home: "Daily quiz · 7 questions", or "Done today, 6 of 7" once taken. **(my call)**

### Desktop

- **Left nav:** Path, Courses, Review (count), Daily quiz, Test yourself, Mock, Progress, Cheat sheet (count), FAQ, Stories, Settings, the light and dark toggle, and a quiet optional "Sign in to sync" link (or the username when signed in).
- **Right panel:** the streak (linking to Progress); the daily quiz; Up next with step progress; reviews due; course progress; the latest rule of thumb.

## Acceptance

- Every popover state renders from fixture events, and each action goes to the right route.
- Keyboard: Tab reaches every building in order, Enter opens its popover, and Esc closes it.
- The Resume bar, Review count, and side panel agree with the derived state.

## Motion

Popovers grow from the tapped building, tabs and the Resume bar respond to taps without flashes (`animate`, `mobile-native`). Before the PR, run `find-animation-opportunities` on the feature and settle what it finds. Everything respects reduced motion (see the motion rules in `foundation/design-system`).

## Left to the builder

Building focus order on an island, and the exact popover placement near screen edges.

## Plan

1. Popover states and actions from derived state.
2. The phone Resume bar, header, and tabs (the More tab after its mockup is approved).
3. The desktop nav and right panel.
4. Keyboard and focus handling, and Playwright suites.

## Tracker

- [ ] Popovers
- [ ] More tab mockup approved
- [ ] Phone Resume bar, header, tabs
- [ ] Desktop nav and panel
- [ ] Keyboard, focus, Playwright
- [ ] Motion pass done (`find-animation-opportunities`, reduced motion checked)
