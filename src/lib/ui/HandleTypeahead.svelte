<script lang="ts">
	import { untrack } from 'svelte';

	import { publicGet } from '#lib/atproto/public';
	import {
		parseTypeaheadActors,
		prepareTypeaheadQuery,
		type TypeaheadActor
	} from '#lib/atproto/typeahead';
	import { CONFIG } from '#lib/config';
	import { plural } from '#lib/format';

	import Avatar from './Avatar.svelte';
	import { typeaheadKeyAction } from './typeahead-keys';

	interface Props {
		/** The field's current text. */
		value?: string;
		/** True while the parent's sign-in runs: no requests, the list stays closed. */
		busy?: boolean;
		/** The input's id. The parent's label points at it; options get sibling ids. */
		inputId?: string;
		placeholder?: string;
	}

	let {
		value = $bindable(''),
		busy = false,
		inputId = 'handle',
		placeholder = 'you.bsky.social'
	}: Props = $props();

	let options = $state<TypeaheadActor[]>([]);
	let open = $state(false);
	let active = $state<number | null>(null);
	// The field is in the prerendered HTML, so before hydration it is a plain
	// text input: the combobox attributes only appear once the component is
	// mounted and can actually serve the list.
	let mounted = $state(false);
	let inputEl = $state<HTMLInputElement | null>(null);
	let rootEl = $state<HTMLDivElement | null>(null);
	let listEl = $state<HTMLUListElement | null>(null);

	const listId = $derived(`${inputId}-suggestions`);
	const expanded = $derived(open && options.length > 0);

	// Request bookkeeping, deliberately non-reactive: seq guards stale
	// responses, controller aborts the in-flight request, timer is the debounce.
	let seq = 0;
	let controller: AbortController | null = null;
	let timer: ReturnType<typeof setTimeout> | undefined;

	// The polite live region: only its text changes, and only when the count
	// changes, so a keystroke that comes back with the same number is not
	// announced again.
	let announcedCount = -1;
	let announcement = $state('');

	function noteCount(n: number): void {
		if (n === announcedCount) return;
		announcedCount = n;
		announcement = n > 0 ? plural(n, 'suggestion', 'suggestions') : '';
	}

	function close(): void {
		open = false;
		active = null;
	}

	function abortInflight(): void {
		controller?.abort();
		controller = null;
	}

	/** The user typed or deleted in the field. */
	function onInput(): void {
		if (busy) return;
		clearTimeout(timer);
		// Every keystroke invalidates the in-flight request and whatever the
		// debounce is about to send: advance the sequence and abort, so a
		// slow response for an older query cannot land after a newer one.
		seq += 1;
		abortInflight();
		const q = prepareTypeaheadQuery(value);
		if (q === null) {
			options = [];
			close();
			noteCount(0);
			return;
		}
		timer = setTimeout(() => {
			void run(q);
		}, CONFIG.typeaheadDebounceMs);
	}

	async function run(q: string): Promise<void> {
		const my = ++seq;
		const ctrl = new AbortController();
		abortInflight();
		controller = ctrl;
		try {
			const body = await publicGet(
				'app.bsky.actor.searchActorsTypeahead',
				{ q, limit: CONFIG.typeaheadLimit },
				ctrl.signal
			);
			// A newer keystroke or request took over: its result wins,
			// this one is ignored.
			if (my !== seq || ctrl.signal.aborted) return;
			options = parseTypeaheadActors(body, CONFIG.typeaheadLimit);
			noteCount(options.length);
			open = options.length > 0;
			active = null;
		} catch {
			// Errors, offline, rate limits and aborts all show nothing.
			if (my !== seq) return;
			close();
		} finally {
			if (controller === ctrl) controller = null;
		}
	}

	/** Pick a suggestion: fill the field, close the list, keep focus. */
	function pick(o: TypeaheadActor): void {
		value = o.handle;
		close();
		inputEl?.focus();
	}

	function onKeydown(e: KeyboardEvent): void {
		const action = typeaheadKeyAction({
			key: e.key,
			ctrlKey: e.ctrlKey,
			altKey: e.altKey,
			metaKey: e.metaKey,
			open,
			count: options.length,
			active
		});
		switch (action.kind) {
			case 'ignore':
				return;
			case 'move':
				e.preventDefault();
				open = true;
				active = action.to;
				// On the first arrow the list is not in the DOM yet; the
				// first row is visible either way.
				(listEl?.children[action.to] as HTMLElement | undefined)?.scrollIntoView({
					block: 'nearest'
				});
				return;
			case 'pick': {
				e.preventDefault();
				if (active !== null && active < options.length) pick(options[active]);
				return;
			}
			case 'close':
				close();
				return;
		}
	}

	// While sign-in runs: no requests, the list stays closed.
	$effect(() => {
		if (busy) {
			abortInflight();
			clearTimeout(timer);
			close();
		}
	});

	// On mount: the combobox attributes arrive, and a real user may have
	// typed before hydration (the field is in the prerendered HTML). With
	// the field focused and holding a query, run the lookup once. The reads
	// are untracked, so this effect runs only on mount.
	$effect(() => {
		mounted = true;
		if (untrack(() => busy)) return;
		const el = untrack(() => inputEl);
		if (el === null || document.activeElement !== el) return;
		const q = untrack(() => prepareTypeaheadQuery(value));
		if (q === null) return;
		clearTimeout(timer);
		abortInflight();
		void run(q);
	});

	// A pointer-down outside the field and its list closes the list.
	$effect(() => {
		const onPointerDown = (e: PointerEvent): void => {
			if (open && rootEl !== null && !rootEl.contains(e.target as Node)) close();
		};
		document.addEventListener('pointerdown', onPointerDown);
		return () => document.removeEventListener('pointerdown', onPointerDown);
	});

	// On destroy: cancel the debounce and abort an in-flight request.
	$effect(() => {
		return () => {
			clearTimeout(timer);
			abortInflight();
		};
	});
</script>

<div class="typeahead" bind:this={rootEl}>
	<input
		bind:this={inputEl}
		bind:value
		id={inputId}
		type="text"
		role={mounted ? 'combobox' : undefined}
		aria-haspopup={mounted ? 'listbox' : undefined}
		aria-expanded={mounted ? expanded : undefined}
		aria-controls={mounted ? listId : undefined}
		aria-autocomplete={mounted ? 'list' : undefined}
		aria-activedescendant={mounted && expanded && active !== null
			? `${inputId}-option-${active}`
			: undefined}
		{placeholder}
		autocomplete="off"
		autocapitalize="none"
		spellcheck="false"
		disabled={busy}
		oninput={onInput}
		onkeydown={onKeydown}
	/>
	{#if expanded}
		<ul id={listId} bind:this={listEl} class="list" role="listbox" aria-label="Matching accounts">
			{#each options as o, i (o.did)}
				<!-- Keyboard selection lives on the input (the ARIA combobox
					pattern); the option itself is not focusable. -->
				<!-- svelte-ignore a11y_click_events_have_key_events -->
				<li
					id={`${inputId}-option-${i}`}
					role="option"
					aria-selected={i === active}
					class="opt"
					onclick={() => pick(o)}
				>
					<Avatar src={o.avatar} name={o.displayName ?? o.handle} size={32} />
					<span class="txt">
						{#if o.displayName}
							<span class="name">{o.displayName}</span>
						{/if}
						<span class="handle">{o.handle}</span>
					</span>
				</li>
			{/each}
		</ul>
	{/if}
	<p class="visually-hidden" role="status">{announcement}</p>
</div>

<style>
	.typeahead {
		position: relative;
	}

	.typeahead input {
		min-height: var(--tap);
		padding: 0 var(--space-md);
		font: inherit;
		color: var(--color-text);
		background: var(--color-bg);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-md);
		width: 100%;
	}

	.typeahead input::placeholder {
		color: var(--color-text-muted);
	}

	.list {
		list-style: none;
		margin: var(--space-sm) 0 0;
		padding: var(--space-xs);
		background: var(--color-surface);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-md);
	}

	.opt {
		display: flex;
		align-items: center;
		gap: var(--space-sm);
		min-height: var(--tap);
		padding: var(--space-xs) var(--space-sm);
		border-radius: var(--radius-sm);
		cursor: pointer;
	}

	.opt[aria-selected='true'] {
		background: var(--color-surface-2);
	}

	.txt {
		display: flex;
		flex-direction: column;
		gap: 1px;
		min-width: 0;
	}

	.name,
	.handle {
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.name {
		font-weight: 600;
	}

	.handle {
		font-size: var(--text-sm);
		color: var(--color-text-muted);
	}
</style>
