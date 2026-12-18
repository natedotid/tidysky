# Changelog

## 1.2.7

TidySky's code now lives on Tangled, at tangled.org/nate.id/tidysky. Issues and pull requests are there now, and the GitHub repository is an archived, read-only copy.

- The Settings issue link and the Privacy page's source link now point at Tangled.

## 1.2.6

- The profile preview's "Why it's flagged" section is now "Worth knowing". Labels people put on themselves, like Bluesky's logged-out visibility setting, no longer show up there or in the follower breakdown on Insights.
- Labels and languages in the preview read in plain words ("Labeled as spam", "English").

No new permissions.

## 1.2.5

- Shared links to the Methodology and Privacy pages now show a preview card with the page's title, description and the TidySky image.

## 1.2.4

- The sign-in explainer link moved out of the sign-in card into the note below it, as "How signing in works".

## 1.2.3

- On wider screens, the app's navigation now sits in a header at the top, with links to Insights, Clean up, Lists and Settings. Phones keep the tab bar at the bottom.
- A "What's this?" link under the sign-in button opens a plain-language explanation of how signing in with Bluesky works.

No new permissions.

## 1.2.2

What's new:

- Handle suggestions at sign-in. As you type your handle, matching accounts appear with their avatar, name and handle. Pick one with the arrow keys and Enter, or tap it. Typing your full handle works as before.
- If suggestions can't load, the list simply doesn't appear.

Other changes:

- The privacy page now says that, on the sign-in page, the letters you type in the handle field are sent to Bluesky's public API to suggest matching accounts.
- The line under the sign-in form says you approve TidySky on your Bluesky server's sign-in page, and that what TidySky reads about your account stays on this device.
- Methodology: clearer wording on why follow-back shows as unknown while a block applies.

## 1.2.1

A small fix release.

- "When they post" is now a 24-hour chart of when the people you follow post, in your time zone. It only uses accounts whose recent posts cover at least two days, says how many accounts it used, and no longer shifts with the time you scanned. The weekday view is gone: 30 recent posts can't tell weekdays apart for busy accounts.
- "When you post" says how many posts it's based on. With fewer than 50, it shows a 24-hour chart and the part of the day you post most, instead of a mostly empty weekday grid.
- "When you followed them" starts at the month you created your account, instead of showing empty months before it.
- Recent changes on Clean up has proper side margins on phones.
- Wording: "How big are they" reads "10k to 99k followers", "How active are they" says when everyone has posted in the last 90 days, "What you post" says it counts reposts, and the account-age tile is tidier.
- Settings links to GitHub issues for ideas and bugs.

No new permissions.

## 1.2.0

Hidden from you. A moderation list you subscribe to can mute or block people you follow. A new Insights card lists each list that's hiding someone you follow and how many, and Clean up rows say why ("Muted by list: ..."). It also shows anyone you follow who has blocked you.

Profile preview. Tap a name in Clean up to see the account's bio, activity and your interactions, and select or keep them without leaving the page.

Keyboard shortcuts in Clean up on desktop. Press `?` to see them.

Also:

- New filters: Hidden by a list, Blocks you, and Followed by no one you follow, plus presets for the first two
- Follow-back shows as unknown while a block applies, instead of "doesn't follow back"
- Very low posting rates show as "<0.1/day" instead of "0/day"
- The CSV export adds hidden_by_list, blocks_you and known_followers
- A not-found page, and developer pages are no longer reachable on the live site
- Sheets focus their title when they open, for screen readers
- Source code links in the footer, Settings and the Privacy page
- Dependency updates

No new permissions. Everything still runs in your browser.

Earlier release notes are on the archived GitHub repository's Releases page, `https://github.com/natedotid/tidysky/releases`.
