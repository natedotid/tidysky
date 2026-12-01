/**
 * The sign-in handle typeahead, as pure functions: the query the handle
 * field's text turns into, and the parse of the public AppView's
 * searchActorsTypeahead response. The Svelte component owns the request
 * (debounce and abort) and only calls these.
 */

export interface TypeaheadActor {
	did: string;
	handle: string;
	displayName: string | null;
	avatar: string | null;
}

function isRecord(v: unknown): v is Record<string, unknown> {
	return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/**
 * The query to send for the handle field's current text, or null when
 * nothing should be sent: the text is trimmed and a leading @ is dropped;
 * anything under 2 characters stays local, and so does a did: string,
 * which is already unambiguous and the typeahead does not search.
 */
export function prepareTypeaheadQuery(value: string): string | null {
	const q = value.trim().replace(/^@/, '');
	if (q.length < 2) return null;
	if (q.startsWith('did:')) return null;
	return q;
}

/**
 * The usable actors from a searchActorsTypeahead response: only entries
 * with a string did and a usable handle string (the AppView answers
 * "handle.invalid" for a handle it can no longer verify). A missing
 * actors array or any other malformed shape yields an empty list, never
 * a throw, and the result is capped at `cap`.
 */
export function parseTypeaheadActors(body: unknown, cap: number): TypeaheadActor[] {
	if (!isRecord(body) || !Array.isArray(body['actors'])) return [];
	const actors = body['actors'] as readonly unknown[];
	const out: TypeaheadActor[] = [];
	for (const entry of actors) {
		if (out.length >= cap) break;
		if (!isRecord(entry)) continue;
		const did = entry['did'];
		const handle = entry['handle'];
		if (typeof did !== 'string' || typeof handle !== 'string') continue;
		if (handle === 'handle.invalid') continue;
		const displayName = typeof entry['displayName'] === 'string' ? entry['displayName'] : null;
		const avatar = typeof entry['avatar'] === 'string' ? entry['avatar'] : null;
		out.push({ did, handle, displayName, avatar });
	}
	return out;
}
