import { describe, expect, it } from 'vitest';

import { parseTypeaheadActors, prepareTypeaheadQuery } from './typeahead';

describe('prepareTypeaheadQuery', () => {
	it('trims and drops a leading @', () => {
		expect(prepareTypeaheadQuery('  @nate.id  ')).toBe('nate.id');
	});

	it('queries from 2 characters', () => {
		expect(prepareTypeaheadQuery('na')).toBe('na');
	});

	it('does not query fewer than 2 characters', () => {
		expect(prepareTypeaheadQuery('')).toBeNull();
		expect(prepareTypeaheadQuery(' ')).toBeNull();
		expect(prepareTypeaheadQuery('n')).toBeNull();
		expect(prepareTypeaheadQuery('@n')).toBeNull();
	});

	it('does not query a did: string', () => {
		expect(prepareTypeaheadQuery('did:plc:abc123')).toBeNull();
		expect(prepareTypeaheadQuery(' did:plc:abc123 ')).toBeNull();
	});
});

describe('parseTypeaheadActors', () => {
	it('keeps only actors with a string did and a usable handle', () => {
		const body = {
			actors: [
				{ did: 'did:plc:a', handle: 'a.bsky.social' },
				{ did: 'did:plc:b', handle: 'handle.invalid' },
				{ handle: 'c.bsky.social' },
				{ did: 42, handle: 'd.bsky.social' },
				{ did: 'did:plc:e', handle: null },
				'stray',
				{ did: 'did:plc:f', handle: 'f.bsky.social' }
			]
		};

		expect(parseTypeaheadActors(body, 5)).toEqual([
			{ did: 'did:plc:a', handle: 'a.bsky.social', displayName: null, avatar: null },
			{ did: 'did:plc:f', handle: 'f.bsky.social', displayName: null, avatar: null }
		]);
	});

	it('keeps a real handle that merely contains the word invalid', () => {
		const body = {
			actors: [{ did: 'did:plc:g', handle: 'invalid.example.com' }]
		};

		expect(parseTypeaheadActors(body, 5)).toEqual([
			{ did: 'did:plc:g', handle: 'invalid.example.com', displayName: null, avatar: null }
		]);
	});

	it('keeps display names and avatars when present', () => {
		const body = {
			actors: [
				{
					did: 'did:plc:a',
					handle: 'a.bsky.social',
					displayName: 'Ann',
					avatar: 'https://static.example.invalid/a.png'
				}
			]
		};

		expect(parseTypeaheadActors(body, 5)).toEqual([
			{
				did: 'did:plc:a',
				handle: 'a.bsky.social',
				displayName: 'Ann',
				avatar: 'https://static.example.invalid/a.png'
			}
		]);
	});

	it('treats display name and avatar as optional', () => {
		const body = { actors: [{ did: 'did:plc:a', handle: 'a.bsky.social' }] };

		expect(parseTypeaheadActors(body, 5)).toEqual([
			{ did: 'did:plc:a', handle: 'a.bsky.social', displayName: null, avatar: null }
		]);
	});

	it('tolerates a missing actors array or a malformed response', () => {
		expect(parseTypeaheadActors({}, 5)).toEqual([]);
		expect(parseTypeaheadActors(null, 5)).toEqual([]);
		expect(parseTypeaheadActors('nope', 5)).toEqual([]);
		expect(parseTypeaheadActors({ actors: 'nope' }, 5)).toEqual([]);
		expect(parseTypeaheadActors({ actors: [null, 3, {}] }, 5)).toEqual([]);
	});

	it('caps the result at the limit', () => {
		const actors = Array.from({ length: 7 }, (_, i) => ({
			did: `did:plc:${i}`,
			handle: `${i}.bsky.social`
		}));

		const out = parseTypeaheadActors({ actors }, 5);

		expect(out).toHaveLength(5);
		expect(out.map((a) => a.did)).toEqual([
			'did:plc:0',
			'did:plc:1',
			'did:plc:2',
			'did:plc:3',
			'did:plc:4'
		]);
	});
});
