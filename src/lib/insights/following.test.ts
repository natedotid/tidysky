import { describe, expect, it } from 'vitest';

import { busiestHour } from '#lib/charts/busiest';
import { CONFIG } from '#lib/config';
import type {
	ActivitySummary,
	FollowAccount,
	InteractionKind,
	InteractionSummary,
	ProfileViewer
} from '#lib/scan/types';
import {
	activityBuckets,
	feedShare,
	followBack,
	followBackTakeaway,
	followedByMonth,
	followedInLastDays,
	followedMonthsBack,
	hiddenFromYou,
	listHref,
	interactionBuckets,
	interactionCount,
	leastActive,
	leastInteracted,
	mostActive,
	mostInteracted,
	sizeBucketPhrase,
	sizeDistribution,
	whatTheyPost,
	whenTheyPostFootnote,
	whenTheyPostHours
} from './following';

const NOW = new Date(2026, 10, 6); // 6 Nov 2026, local

const DAY = 86_400_000;
const daysAgo = (n: number): string => new Date(NOW.getTime() - n * DAY).toISOString();

function act(over: Partial<ActivitySummary> = {}): ActivitySummary {
	return {
		sampleSize: 0,
		exhausted: false,
		lastActiveAt: null,
		lastPostAt: null,
		itemsPerDay: 0,
		share: { post: 0, reply: 0, quote: 0, repost: 0 },
		media: { text: 0, image: 0, video: 0, link: 0, quote: 0 },
		weekdayHour: Array.from({ length: 7 }, () => new Array<number>(24).fill(0)),
		topLangs: [],
		medianWords: 0,
		...over
	};
}

function ix(lastAt: string | null, lastKind: InteractionKind = 'like'): InteractionSummary {
	return {
		lastAt,
		lastKind: lastAt === null ? null : lastKind,
		lastByKind: {
			like: null,
			repost: null,
			reply: null,
			quote: null,
			mention: null,
			...(lastAt !== null && lastKind !== null ? { [lastKind]: lastAt } : {})
		},
		countsByKind: {
			like: 0,
			repost: 0,
			reply: 0,
			quote: 0,
			mention: 0,
			...(lastAt !== null && lastKind !== null ? { [lastKind]: 1 } : {})
		}
	};
}

/** Like ix, but with arbitrary per-kind counts (lastByKind stays null). */
function ixCounts(
	lastAt: string | null,
	counts: Partial<Record<InteractionKind, number>> = {}
): InteractionSummary {
	const c = { like: 0, repost: 0, reply: 0, quote: 0, mention: 0, ...counts };
	const lastKind =
		(['like', 'repost', 'reply', 'quote', 'mention'] as const).find((k) => c[k] > 0) ?? null;
	return {
		lastAt,
		lastKind,
		lastByKind: { like: null, repost: null, reply: null, quote: null, mention: null },
		countsByKind: c
	};
}

function acct(over: Partial<FollowAccount> = {}): FollowAccount {
	return {
		did: 'did:plc:test',
		handle: 'test.bsky.social',
		displayName: null,
		avatar: null,
		description: null,
		followRkeys: [],
		followedAt: null,
		createdAt: null,
		followersCount: null,
		followsCount: null,
		postsCount: null,
		followsYou: null,
		viewer: null,
		labels: [],
		status: 'active',
		activity: null,
		profileScannedAt: null,
		activityScannedAt: null,
		interaction: null,
		...over
	};
}

describe('feedShare', () => {
	it('halfCount is 1 for shares of 50/30/20', () => {
		const accounts = [
			acct({ did: 'did:plc:a', activity: act({ itemsPerDay: 5 }) }),
			acct({ did: 'did:plc:b', activity: act({ itemsPerDay: 3 }) }),
			acct({ did: 'did:plc:c', activity: act({ itemsPerDay: 2 }) })
		];
		const r = feedShare(accounts);
		expect(r.total).toBe(10);
		expect(r.halfCount).toBe(1);
		expect(r.top.map((t) => t.account.did)).toEqual(['did:plc:a', 'did:plc:b', 'did:plc:c']);
		expect(r.top[0].share).toBeCloseTo(0.5);
	});

	it('adds accounts until the combined share reaches 50%', () => {
		const accounts = Array.from({ length: 4 }, (_, i) =>
			acct({ did: `did:plc:${i}`, activity: act({ itemsPerDay: 1 }) })
		);
		expect(feedShare(accounts).halfCount).toBe(2);
	});

	it('excludes accounts without activity and caps top at 10', () => {
		const accounts = [
			...Array.from({ length: 12 }, (_, i) =>
				acct({ did: `did:plc:${i}`, activity: act({ itemsPerDay: 1 }) })
			),
			acct({ did: 'did:plc:none' })
		];
		const r = feedShare(accounts);
		expect(r.top).toHaveLength(10);
		expect(r.top.every((t) => t.account.did !== 'did:plc:none')).toBe(true);
	});
});

describe('activityBuckets', () => {
	it('puts each account in exactly one bucket', () => {
		const accounts = [
			acct({ did: 'a7', activity: act({ lastActiveAt: daysAgo(3), itemsPerDay: 1 }) }),
			acct({ did: 'a30', activity: act({ lastActiveAt: daysAgo(20), itemsPerDay: 1 }) }),
			acct({ did: 'a90', activity: act({ lastActiveAt: daysAgo(50), itemsPerDay: 1 }) }),
			acct({ did: 'quiet-old', activity: act({ lastActiveAt: daysAgo(200) }) }),
			// No items in the sample, but the profile says they have posted.
			acct({ did: 'quiet-nosample', activity: act(), postsCount: 10 }),
			acct({ did: 'never', activity: act(), postsCount: 0 }),
			acct({
				did: 'gone',
				status: 'gone',
				activity: act({ lastActiveAt: daysAgo(1), itemsPerDay: 5 })
			}),
			acct({ did: 'unknown-noact' }),
			acct({
				did: 'blocked',
				status: 'blocked',
				activity: act({ lastActiveAt: daysAgo(1), itemsPerDay: 5 })
			})
		];
		const b = activityBuckets(accounts, NOW);
		expect(b).toEqual({
			active7: 1,
			active30: 1,
			active90: 1,
			quiet: 2,
			never: 1,
			gone: 1,
			unknown: 2
		});
		const sum = b.active7 + b.active30 + b.active90 + b.quiet + b.never + b.gone + b.unknown;
		expect(sum).toBe(accounts.length);
	});

	it('bucket edges are inclusive: 7 and 30 days old stay in the younger bucket', () => {
		const b = activityBuckets(
			[
				acct({ did: 'e7', activity: act({ lastActiveAt: daysAgo(7) }) }),
				acct({ did: 'e30', activity: act({ lastActiveAt: daysAgo(30) }) }),
				acct({ did: 'e31', activity: act({ lastActiveAt: daysAgo(31) }) })
			],
			NOW
		);
		expect(b.active7).toBe(1);
		expect(b.active30).toBe(1);
		expect(b.active90).toBe(1);
	});
});

describe('interactionBuckets', () => {
	it('puts each active account in exactly one bucket', () => {
		const accounts = [
			acct({ did: 'a30', interaction: ix(daysAgo(10)) }),
			acct({ did: 'a90', interaction: ix(daysAgo(50), 'reply') }),
			acct({ did: 'old', interaction: ix(daysAgo(200), 'repost') }),
			acct({ did: 'none', interaction: ix(null) }),
			acct({ did: 'unchecked' }),
			// Non-active accounts can't be interacted with: ignored entirely.
			acct({ did: 'gone', status: 'gone', interaction: ix(null) }),
			acct({ did: 'dead', status: 'deactivated', interaction: ix(daysAgo(10)) })
		];
		const b = interactionBuckets(accounts, NOW);
		expect(b).toEqual({ in30: 1, in31To90: 1, in91To365: 1, none: 1, unchecked: 1, checked: 4 });
		expect(b.in30 + b.in31To90 + b.in91To365 + b.none + b.unchecked).toBe(5);
	});

	it('ignores non-active accounts, checked or not', () => {
		const b = interactionBuckets(
			[
				acct({ did: 'gone', status: 'gone', interaction: ix(null) }),
				acct({ did: 'dead', status: 'deactivated', interaction: ix(daysAgo(1)) }),
				acct({ did: 'down', status: 'takendown' })
			],
			NOW
		);
		expect(b).toEqual({ in30: 0, in31To90: 0, in91To365: 0, none: 0, unchecked: 0, checked: 0 });
	});

	it('bucket edges are inclusive: 30 and 90 days old stay in the younger bucket', () => {
		const b = interactionBuckets(
			[
				acct({ did: 'e30', interaction: ix(daysAgo(30)) }),
				acct({ did: 'e31', interaction: ix(daysAgo(31)) }),
				acct({ did: 'e90', interaction: ix(daysAgo(90)) }),
				acct({ did: 'e91', interaction: ix(daysAgo(91)) })
			],
			NOW
		);
		expect(b.in30).toBe(1);
		expect(b.in31To90).toBe(2);
		expect(b.in91To365).toBe(1);
		expect(b.checked).toBe(4);
	});

	it('counts only checked accounts in checked', () => {
		const b = interactionBuckets([acct({ did: 'u' }), acct({ did: 'u2' })], NOW);
		expect(b.checked).toBe(0);
		expect(b.unchecked).toBe(2);
	});
});

describe('interactionCount', () => {
	it('sums the five kinds, plain total, no weighting', () => {
		const a = acct({
			interaction: {
				lastAt: daysAgo(1),
				lastKind: 'like',
				lastByKind: { like: daysAgo(1), repost: null, reply: null, quote: null, mention: null },
				countsByKind: { like: 3, repost: 1, reply: 2, quote: 1, mention: 3 }
			}
		});
		expect(interactionCount(a)).toBe(10);
	});

	it('is zero for a checked account with no interactions', () => {
		expect(interactionCount(acct({ interaction: ix(null) }))).toBe(0);
	});

	it('is null for an unchecked account', () => {
		expect(interactionCount(acct())).toBeNull();
	});
});

describe('mostActive and leastActive', () => {
	const xs = [
		acct({ did: 'slow', activity: act({ itemsPerDay: 1 }) }),
		acct({ did: 'fast', activity: act({ itemsPerDay: 9 }) }),
		acct({ did: 'mid', activity: act({ itemsPerDay: 5 }) }),
		acct({ did: 'inactive' })
	];

	it('mostActive is descending, top n, active only', () => {
		expect(mostActive(xs, 2).map((a) => a.did)).toEqual(['fast', 'mid']);
	});

	it('leastActive is the quietest of the active, ascending', () => {
		expect(leastActive(xs, 2).map((a) => a.did)).toEqual(['slow', 'mid']);
	});
});

describe('mostInteracted and leastInteracted', () => {
	it('mostInteracted: count descending, ties by the more recent last interaction then DID', () => {
		const accounts = [
			acct({ did: 'a-ten-old', interaction: ixCounts(daysAgo(100), { like: 10 }) }),
			acct({ did: 'b-ten-new', interaction: ixCounts(daysAgo(10), { repost: 10 }) }),
			acct({ did: 'c-five', interaction: ixCounts(daysAgo(1), { like: 4, reply: 1 }) }),
			acct({ did: 'g-one', interaction: ixCounts(daysAgo(50), { mention: 1 }) })
		];
		expect(mostInteracted(accounts, 10).map((a) => a.did)).toEqual([
			'b-ten-new',
			'a-ten-old',
			'c-five',
			'g-one'
		]);
	});

	it('mostInteracted excludes zero counts, unchecked and non-active accounts, and caps at n', () => {
		const accounts = [
			acct({ did: 'zero', interaction: ix(null) }),
			acct({ did: 'unchecked' }),
			acct({ did: 'gone', status: 'gone', interaction: ixCounts(daysAgo(1), { like: 99 }) }),
			acct({ did: 'one', interaction: ixCounts(daysAgo(1), { like: 1 }) }),
			acct({ did: 'two', interaction: ixCounts(daysAgo(1), { like: 2 }) }),
			acct({ did: 'three', interaction: ixCounts(daysAgo(1), { like: 3 }) })
		];
		expect(mostInteracted(accounts, 10).map((a) => a.did)).toEqual(['three', 'two', 'one']);
		expect(mostInteracted(accounts, 1).map((a) => a.did)).toEqual(['three']);
	});

	it('leastInteracted: count ascending, ties by the busier account then DID', () => {
		const accounts = [
			acct({ did: 'a-zero-slow', interaction: ix(null), activity: act({ itemsPerDay: 1 }) }),
			acct({ did: 'b-zero-fast', interaction: ix(null), activity: act({ itemsPerDay: 9 }) }),
			acct({
				did: 'c-two',
				interaction: ixCounts(daysAgo(1), { like: 2 }),
				activity: act({ itemsPerDay: 5 })
			})
		];
		expect(leastInteracted(accounts, 10).map((a) => a.did)).toEqual([
			'b-zero-fast',
			'a-zero-slow',
			'c-two'
		]);
	});

	it('leastInteracted needs a posting, checked, active account, and caps at n', () => {
		const accounts = [
			acct({ did: 'inactive', interaction: ix(null) }),
			acct({ did: 'unchecked', activity: act({ itemsPerDay: 3 }) }),
			acct({
				did: 'gone',
				status: 'gone',
				interaction: ix(null),
				activity: act({ itemsPerDay: 9 })
			}),
			acct({ did: 'one', interaction: ix(null), activity: act({ itemsPerDay: 2 }) })
		];
		expect(leastInteracted(accounts, 10).map((a) => a.did)).toEqual(['one']);
		expect(leastInteracted(accounts, 0).map((a) => a.did)).toEqual([]);
	});
});

describe('whenTheyPostHours', () => {
	const zeroGrid = (): number[][] => Array.from({ length: 7 }, () => new Array<number>(24).fill(0));
	const at = (g: number[][], day: number, hour: number, count: number): number[][] => {
		g[day][hour] = count;
		return g;
	};
	/** 30 posts all at `hour`, `perDay` a day: a 30 / perDay-day sample. */
	const steady = (hour: number, perDay: number) =>
		act({ sampleSize: 30, itemsPerDay: perDay, weekdayHour: at(zeroGrid(), 0, hour, 30) });

	it('excludes an account whose recent posts cover under two days', () => {
		// 30 posts at 120 a day is a quarter day of history: too little to
		// read a daily pattern from.
		const r = whenTheyPostHours([acct({ did: 'busy', activity: steady(13, 120) })]);
		expect(r.included).toBe(0);
		expect(r.excluded).toBe(1);
		expect(r.enough).toBe(false);
		expect(r.hours.every((v) => v === 0)).toBe(true);
	});

	it('the hour mix does not move with the days the sample happened to cover', () => {
		// The same 30 posts at 1pm, 3 a day, but one sample landed on
		// Mondays and the other on Fridays: only the scan time moved, so the
		// hours must come out the same.
		const monday = at(zeroGrid(), 1, 13, 30);
		const friday = at(zeroGrid(), 5, 13, 30);
		const a = whenTheyPostHours([
			acct({ did: 'a', activity: act({ sampleSize: 30, itemsPerDay: 3, weekdayHour: monday }) })
		]);
		const b = whenTheyPostHours([
			acct({ did: 'b', activity: act({ sampleSize: 30, itemsPerDay: 3, weekdayHour: friday }) })
		]);
		expect(b.hours).toEqual(a.hours);
		expect(a.included).toBe(1);
		expect(a.hours[13]).toBe(3);
	});

	it('includes an account whose sample is its whole history, even a short one', () => {
		const r = whenTheyPostHours([
			acct({
				did: 'new',
				activity: act({
					sampleSize: 3,
					exhausted: true,
					itemsPerDay: 3,
					weekdayHour: at(zeroGrid(), 2, 10, 3)
				})
			})
		]);
		expect(r.included).toBe(1);
		expect(r.excluded).toBe(0);
		expect(r.hours[10]).toBe(3);
	});

	it('weighs each account by its rate, so the busiest hour is right', () => {
		const r = whenTheyPostHours([
			acct({ did: 'a', activity: steady(9, 10) }),
			acct({ did: 'b', activity: steady(21, 2) })
		]);
		expect(r.hours[9]).toBe(10);
		expect(r.hours[21]).toBe(2);
		expect(busiestHour(r.hours)).toBe(9);
	});

	it('needs ten qualifying accounts before it says enough', () => {
		const mk = (i: number) => acct({ did: `a${i}`, activity: steady(13, 3) });
		const nine = Array.from({ length: CONFIG.whenTheyPostMinAccounts - 1 }, (_, i) => mk(i));
		expect(whenTheyPostHours(nine).enough).toBe(false);
		expect(whenTheyPostHours([...nine, mk(9)]).enough).toBe(true);
	});

	it('ignores accounts that are gone, not active', () => {
		const s = steady(13, 3);
		const r = whenTheyPostHours([
			acct({ did: 'gone', status: 'gone', activity: s }),
			acct({ did: 'dead', status: 'deactivated', activity: s })
		]);
		expect(r.included).toBe(0);
		expect(r.excluded).toBe(0);
		expect(r.enough).toBe(false);
	});
});

describe('whenTheyPostFootnote', () => {
	it('uses the right plurals and drops the busy clause at zero', () => {
		expect(whenTheyPostFootnote(1, 0)).toBe('In your time zone. Estimated from 1 account.');
		expect(whenTheyPostFootnote(12, 0)).toBe('In your time zone. Estimated from 12 accounts.');
		expect(whenTheyPostFootnote(12, 1)).toBe(
			'In your time zone. Estimated from 12 accounts; 1 account posts too often to tell from their recent posts.'
		);
		expect(whenTheyPostFootnote(12, 3)).toBe(
			'In your time zone. Estimated from 12 accounts; 3 accounts post too often to tell from their recent posts.'
		);
	});
});

describe('whatTheyPost', () => {
	it('multiplies shares by sample size and sums media and languages', () => {
		const r = whatTheyPost([
			acct({
				did: 'a',
				activity: act({
					sampleSize: 10,
					share: { post: 0.5, reply: 0.25, quote: 0.25, repost: 0 },
					media: { text: 4, image: 1, video: 0, link: 0, quote: 0 },
					topLangs: [
						['en', 8],
						['ja', 2]
					]
				})
			}),
			acct({
				did: 'b',
				activity: act({
					sampleSize: 20,
					share: { post: 0, reply: 0, quote: 0, repost: 1 },
					media: { text: 6, image: 0, video: 0, link: 0, quote: 0 },
					topLangs: [
						['en', 10],
						['de', 5]
					]
				})
			})
		]);
		expect(r.kinds).toEqual({ post: 5, reply: 2.5, quote: 2.5, repost: 20 });
		expect(r.media.text).toBe(10);
		expect(r.media.image).toBe(1);
		expect(r.langs).toEqual([
			['en', 18],
			['de', 5],
			['ja', 2]
		]);
	});
});

describe('sizeDistribution', () => {
	it('keeps only the non-null follower counts', () => {
		expect(
			sizeDistribution([
				acct({ did: 'a', followersCount: 5 }),
				acct({ did: 'b' }),
				acct({ did: 'c', followersCount: 10 })
			])
		).toEqual([5, 10]);
	});
});

describe('sizeBucketPhrase', () => {
	it('reads the "0" bucket as no followers', () => {
		expect(sizeBucketPhrase('0')).toBe('no followers');
	});

	it('reads every range bucket as "from to followers"', () => {
		expect(sizeBucketPhrase('1–9')).toBe('1 to 9 followers');
		expect(sizeBucketPhrase('10–99')).toBe('10 to 99 followers');
		expect(sizeBucketPhrase('100–999')).toBe('100 to 999 followers');
		expect(sizeBucketPhrase('1k–9.9k')).toBe('1k to 9.9k followers');
		expect(sizeBucketPhrase('10k–99k')).toBe('10k to 99k followers');
	});

	it('reads the open bucket as "or more followers"', () => {
		expect(sizeBucketPhrase('100k+')).toBe('100k or more followers');
	});
});

describe('followedByMonth', () => {
	it('includes empty months, oldest first, and ignores follows outside the window', () => {
		// Local midday dates: a UTC-midnight string would shift calendar day
		// in timezones behind UTC.
		const accounts = [
			acct({ did: 'a', followedAt: new Date(2026, 8, 15, 12).toISOString() }),
			acct({ did: 'b', followedAt: new Date(2026, 8, 20, 12).toISOString() }),
			acct({ did: 'c', followedAt: new Date(2026, 10, 1, 12).toISOString() }),
			acct({ did: 'old', followedAt: new Date(2025, 8, 15, 12).toISOString() }),
			acct({ did: 'none' })
		];
		expect(followedByMonth(accounts, NOW, 3)).toEqual([
			{ month: '2026-09', count: 2 },
			{ month: '2026-10', count: 0 },
			{ month: '2026-11', count: 1 }
		]);
	});
});

describe('followedMonthsBack', () => {
	// NOW is 6 Nov 2026 (month index 10).
	it('a 2-month-old account shows 3 months (the floor, from its creation month)', () => {
		expect(followedMonthsBack(new Date(2026, 8, 6).toISOString(), NOW)).toBe(3);
	});

	it('a 5-month-old account starts at its creation month (6 months back)', () => {
		expect(followedMonthsBack(new Date(2026, 5, 6).toISOString(), NOW)).toBe(6);
	});

	it('a 2-year-old account is capped at 12 months', () => {
		expect(followedMonthsBack(new Date(2024, 10, 6).toISOString(), NOW)).toBe(12);
	});

	it('an unknown creation date keeps 12 months', () => {
		expect(followedMonthsBack(null, NOW)).toBe(12);
	});

	it('a brand-new account (created this month) still shows the 3-month floor', () => {
		expect(followedMonthsBack(new Date(2026, 10, 1).toISOString(), NOW)).toBe(3);
	});
});

describe('followBack', () => {
	it('counts yes, no and unknown', () => {
		expect(
			followBack([
				acct({ did: 'a', followsYou: true }),
				acct({ did: 'b', followsYou: false }),
				acct({ did: 'c' }),
				acct({ did: 'd', followsYou: true })
			])
		).toEqual({ yes: 2, no: 1, unknown: 1 });
	});
});

describe('followBackTakeaway', () => {
	it('counts everything when no status is unknown', () => {
		expect(followBackTakeaway({ yes: 7, no: 3, unknown: 0 })).toBe('70% follow you back.');
	});

	it('says what the percentage counts when some statuses are unknown', () => {
		expect(followBackTakeaway({ yes: 7, no: 3, unknown: 50 })).toBe(
			'70% of the accounts TidySky could check follow you back.'
		);
	});

	it('is null when nothing is known', () => {
		expect(followBackTakeaway({ yes: 0, no: 0, unknown: 10 })).toBeNull();
	});
});

const sportsList = { uri: 'at://did:plc:owner/app.bsky.graph.list/rk1', name: 'Sports spoilers' };
const replyList = { uri: 'at://did:plc:owner/app.bsky.graph.list/rk2', name: 'Reply guys' };

function viewer(over: Partial<ProfileViewer> = {}): ProfileViewer {
	return {
		mutedByList: null,
		blockingByList: null,
		blockedBy: false,
		blockingPersonally: false,
		knownFollowers: null,
		...over
	};
}

describe('hiddenFromYou', () => {
	it('counts the hidden active follows, one row per list, largest first', () => {
		const accounts = [
			acct({ did: 'a', viewer: viewer({ mutedByList: sportsList }) }),
			acct({ did: 'b', viewer: viewer({ mutedByList: sportsList }) }),
			acct({ did: 'c', viewer: viewer({ mutedByList: sportsList }) }),
			acct({ did: 'd', viewer: viewer({ blockingByList: replyList }) }),
			acct({ did: 'e', viewer: viewer({ blockedBy: true }) }),
			acct({ did: 'f', viewer: viewer() }),
			// A dead follow is not an active follow: it does not count.
			acct({ did: 'g', status: 'gone', viewer: viewer({ mutedByList: sportsList }) }),
			// No viewer reading at all: the scan is not readable.
			acct({ did: 'h' })
		];
		const s = hiddenFromYou(accounts);
		expect(s.read).toBe(false);
		expect(s.hidden).toBe(4);
		expect(s.blocksYou).toBe(1);
		expect(s.lists).toEqual([
			{ uri: sportsList.uri, name: 'Sports spoilers', kind: 'mute', count: 3 },
			{ uri: replyList.uri, name: 'Reply guys', kind: 'block', count: 1 }
		]);
	});

	it('is readable when every active follow has a viewer', () => {
		const s = hiddenFromYou([
			acct({ did: 'a', viewer: viewer() }),
			acct({ did: 'b', viewer: viewer({ blockedBy: true }) }),
			acct({ did: 'g', status: 'gone' }) // dead: no reading needed
		]);
		expect(s.read).toBe(true);
		expect(s.hidden).toBe(0);
		expect(s.blocksYou).toBe(1);
	});

	it('counts one follow once, whatever lists hide it', () => {
		const s = hiddenFromYou([
			acct({
				did: 'a',
				viewer: viewer({ mutedByList: sportsList, blockingByList: replyList })
			})
		]);
		expect(s.hidden).toBe(1);
		expect(s.lists).toHaveLength(2);
	});
});

describe('listHref', () => {
	it('builds the bsky.app list page from the list URI', () => {
		expect(listHref(sportsList.uri)).toBe('https://bsky.app/profile/did:plc:owner/lists/rk1');
	});

	it('is null for a URI that is not a list record', () => {
		expect(listHref('at://did:plc:owner/app.bsky.feed.post/rk1')).toBeNull();
		expect(listHref('did:plc:owner')).toBeNull();
	});

	it('builds the page for a list owned by a did:web account', () => {
		// The owner DID and the rkey are the first and last segments of the
		// URI; a did:web authority's dots, %3A and colons stay inside it.
		expect(listHref('at://did:web:example.com/app.bsky.graph.list/rk1')).toBe(
			'https://bsky.app/profile/did:web:example.com/lists/rk1'
		);
		expect(listHref('at://did:web:localhost%3A2583/app.bsky.graph.list/rk2')).toBe(
			'https://bsky.app/profile/did:web:localhost%3A2583/lists/rk2'
		);
		expect(listHref('at://did:web:example.com:u:alice/app.bsky.graph.list/rk3')).toBe(
			'https://bsky.app/profile/did:web:example.com:u:alice/lists/rk3'
		);
	});
});

describe('followedInLastDays', () => {
	it('counts follows younger than the window', () => {
		const accounts = [
			acct({ did: 'a', followedAt: daysAgo(10) }),
			acct({ did: 'b', followedAt: daysAgo(40) }),
			acct({ did: 'c' })
		];
		expect(followedInLastDays(accounts, NOW, 30)).toBe(1);
	});
});
