import type { Agent } from '@atproto/api';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { LiveSource } from './live-source';

const ME = 'did:plc:me';

describe('LiveSource.getProfiles', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('maps follow-back rows to true, false and null', async () => {
		const fetchMock = vi.fn(
			async () =>
				new Response(
					JSON.stringify({
						relationships: [
							{ did: 'did:plc:a', followedBy: 'at://did:plc:me/app.bsky.graph.follow/r1' },
							{ did: 'did:plc:b' } // no followedBy: they don't follow back
						]
					}),
					{ status: 200, headers: { 'content-type': 'application/json' } }
				)
		);
		vi.stubGlobal('fetch', fetchMock);

		const agent = {
			app: {
				bsky: {
					actor: {
						getProfiles: async ({ actors }: { actors: string[] }) => ({
							data: {
								profiles: actors.map((did: string) => ({
									did,
									handle: `${did.slice(-1)}.bsky.social`
								}))
							}
						})
					}
				}
			}
		} as unknown as Agent;

		const source = new LiveSource(ME, agent);
		const profiles = await source.getProfiles(['did:plc:a', 'did:plc:b', 'did:plc:c']);

		const byDid = new Map(profiles.map((p) => [p.did, p.followsYou]));
		expect(byDid.get('did:plc:a')).toBe(true);
		expect(byDid.get('did:plc:b')).toBe(false);
		// A DID missing from a successful response is unknown, not false.
		expect(byDid.get('did:plc:c')).toBeNull();
		// The DIDs went out as repeated params, not one comma-joined value.
		const calls = fetchMock.mock.calls as unknown as Array<[RequestInfo | URL, RequestInit?]>;
		const url = calls[0][0] as string;
		expect(new URL(url).searchParams.getAll('others')).toEqual([
			'did:plc:a',
			'did:plc:b',
			'did:plc:c'
		]);
	});

	it('keeps follow-back unknown while a block applies, even when the relationship read says followed', async () => {
		const listUri = 'at://did:plc:owner/app.bsky.graph.list/rk1';
		const fetchMock = vi.fn(
			async () =>
				new Response(
					JSON.stringify({
						relationships: [
							{ did: 'did:plc:m', followedBy: 'at://did:plc:me/app.bsky.graph.follow/r1' },
							{ did: 'did:plc:lb', followedBy: 'at://did:plc:me/app.bsky.graph.follow/r2' },
							{ did: 'did:plc:bb', followedBy: 'at://did:plc:me/app.bsky.graph.follow/r3' }
						]
					}),
					{ status: 200, headers: { 'content-type': 'application/json' } }
				)
		);
		vi.stubGlobal('fetch', fetchMock);

		const viewers: Record<string, Record<string, unknown>> = {
			// A list mute does not touch follow-back.
			'did:plc:m': { muted: true, mutedByList: { uri: listUri, name: 'No sports' } },
			// A list block hides the relationship fields: unknown, not false.
			'did:plc:lb': { blocking: listUri, blockingByList: { uri: listUri, name: 'Reply guys' } },
			// They block you: unknown too.
			'did:plc:bb': { blockedBy: true }
		};
		const agent = {
			app: {
				bsky: {
					actor: {
						getProfiles: async ({ actors }: { actors: string[] }) => ({
							data: {
								profiles: actors.map((did: string) => ({
									did,
									handle: `${did.slice(-1)}.bsky.social`,
									viewer: viewers[did]
								}))
							}
						})
					}
				}
			}
		} as unknown as Agent;

		const source = new LiveSource(ME, agent);
		const profiles = await source.getProfiles([
			'did:plc:m',
			'did:plc:lb',
			'did:plc:bb',
			'did:plc:plain'
		]);

		const byDid = new Map(profiles.map((p) => [p.did, p]));
		// The list-mute row keeps its follow-back reading.
		expect(byDid.get('did:plc:m')?.followsYou).toBe(true);
		expect(byDid.get('did:plc:m')?.viewer?.mutedByList).toEqual({
			uri: listUri,
			name: 'No sports'
		});
		// Block in either direction: followsYou unknown, whatever the
		// relationship read said.
		expect(byDid.get('did:plc:lb')?.followsYou).toBeNull();
		expect(byDid.get('did:plc:lb')?.viewer?.blockingByList?.name).toBe('Reply guys');
		expect(byDid.get('did:plc:bb')?.followsYou).toBeNull();
		expect(byDid.get('did:plc:bb')?.viewer?.blockedBy).toBe(true);
		// No viewer at all: the relationship read stands.
		expect(byDid.get('did:plc:plain')?.followsYou).toBeNull();
		expect(byDid.get('did:plc:plain')?.viewer).toBeNull();
	});
});

describe('LiveSource.getProfiles labels', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('keeps only the labels someone else applied', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn(
				async () =>
					new Response(JSON.stringify({ relationships: [] }), {
						status: 200,
						headers: { 'content-type': 'application/json' }
					})
			)
		);
		const agent = {
			app: {
				bsky: {
					actor: {
						getProfiles: async () => ({
							data: {
								profiles: [
									{
										did: 'did:plc:a',
										handle: 'a.bsky.social',
										labels: [
											// The account's own logged-out visibility setting:
											// a privacy preference, not moderation.
											{ val: '!no-unauthenticated', src: 'did:plc:a' },
											// Even a content warning the account applied to
											// itself is its own label, not a labeler's.
											{ val: 'porn', src: 'did:plc:a' }
										]
									},
									{
										did: 'did:plc:b',
										handle: 'b.bsky.social',
										labels: [
											// A labeler's label: kept.
											{ val: 'spam', src: 'did:plc:labeler' },
											// No src: kept, we can't tell who applied it.
											{ val: '!warn' }
										]
									}
								]
							}
						})
					}
				}
			}
		} as unknown as Agent;

		const source = new LiveSource(ME, agent);
		const profiles = await source.getProfiles(['did:plc:a', 'did:plc:b']);

		const byDid = new Map(profiles.map((p) => [p.did, p]));
		expect(byDid.get('did:plc:a')?.labels).toEqual([]);
		expect(byDid.get('did:plc:b')?.labels).toEqual(['spam', '!warn']);
	});
});

describe('LiveSource.listFollowRecords', () => {
	it('reads did:web subjects and takes the rkey from the record URI', async () => {
		const agent = {
			com: {
				atproto: {
					repo: {
						listRecords: async () => ({
							data: {
								records: [
									{
										uri: 'at://did:plc:me/app.bsky.graph.follow/r1',
										value: {
											subject: 'did:web:example.com',
											createdAt: '2026-01-01T00:00:00.000Z'
										}
									},
									{
										uri: 'at://did:plc:me/app.bsky.graph.follow/r2',
										value: {
											subject: 'did:web:localhost%3A2583',
											createdAt: '2026-01-02T00:00:00.000Z'
										}
									},
									{
										uri: 'at://did:plc:me/app.bsky.graph.follow/r3',
										value: {
											subject: 'did:web:example.com:u:alice',
											createdAt: '2026-01-03T00:00:00.000Z'
										}
									},
									{
										// A handle, not a DID: skipped.
										uri: 'at://did:plc:me/app.bsky.graph.follow/r4',
										value: {
											subject: 'someone.bsky.social',
											createdAt: '2026-01-04T00:00:00.000Z'
										}
									}
								],
								cursor: undefined
							}
						})
					}
				}
			}
		} as unknown as Agent;

		const source = new LiveSource(ME, agent);
		const { records } = await source.listFollowRecords(undefined);
		// The DID is the record's subject as-is, the rkey the last segment
		// of its URI; the handle row is dropped.
		expect(records).toEqual([
			{ did: 'did:web:example.com', rkey: 'r1', createdAt: '2026-01-01T00:00:00.000Z' },
			{ did: 'did:web:localhost%3A2583', rkey: 'r2', createdAt: '2026-01-02T00:00:00.000Z' },
			{ did: 'did:web:example.com:u:alice', rkey: 'r3', createdAt: '2026-01-03T00:00:00.000Z' }
		]);
	});
});

describe('LiveSource.listListItems', () => {
	it('reads did:web subjects and list URIs, and takes the rkey from the record URI', async () => {
		const agent = {
			com: {
				atproto: {
					repo: {
						listRecords: async () => ({
							data: {
								records: [
									{
										uri: 'at://did:plc:me/app.bsky.graph.listitem/li1',
										value: {
											subject: 'did:web:example.com',
											list: 'at://did:web:example.com:u:alice/app.bsky.graph.list/rk1'
										}
									},
									{
										uri: 'at://did:plc:me/app.bsky.graph.listitem/li2',
										value: {
											subject: 'did:web:localhost%3A2583',
											list: 'at://did:web:example.com/app.bsky.graph.list/rk2'
										}
									},
									{
										// A handle, not a DID: skipped.
										uri: 'at://did:plc:me/app.bsky.graph.listitem/li3',
										value: {
											subject: 'someone.bsky.social',
											list: 'at://did:web:example.com/app.bsky.graph.list/rk3'
										}
									}
								],
								cursor: undefined
							}
						})
					}
				}
			}
		} as unknown as Agent;

		const source = new LiveSource(ME, agent);
		const { records } = await source.listListItems(undefined);
		expect(records).toEqual([
			{
				rkey: 'li1',
				subject: 'did:web:example.com',
				list: 'at://did:web:example.com:u:alice/app.bsky.graph.list/rk1'
			},
			{
				rkey: 'li2',
				subject: 'did:web:localhost%3A2583',
				list: 'at://did:web:example.com/app.bsky.graph.list/rk2'
			}
		]);
	});
});
