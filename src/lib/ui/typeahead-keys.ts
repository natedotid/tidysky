/**
 * The sign-in handle field's combobox keys, as a pure key-to-action
 * function: every key and both list ends are unit-tested here, and the
 * Svelte component only wires the result to the list.
 *
 * The "current suggestion" is the highlighted row (aria-activedescendant).
 * With the list closed, the first arrow reopens it; Enter with nothing
 * highlighted is left alone so the form submits as usual.
 */

export interface TypeaheadKeyEvent {
	/** The pressed key (KeyboardEvent.key): "ArrowDown", "Enter", "Escape", … */
	key: string;
	ctrlKey: boolean;
	altKey: boolean;
	metaKey: boolean;
	/** The suggestion list is currently shown. */
	open: boolean;
	/** The number of suggestions. */
	count: number;
	/** The highlighted suggestion's index, or null when none. */
	active: number | null;
}

export type TypeaheadAction =
	{ kind: 'ignore' } | { kind: 'move'; to: number } | { kind: 'pick' } | { kind: 'close' };

const ignore: TypeaheadAction = { kind: 'ignore' };

export function typeaheadKeyAction(e: TypeaheadKeyEvent): TypeaheadAction {
	// Modifier combos are the browser's (scroll, reload, …); we never take
	// them over.
	if (e.ctrlKey || e.altKey || e.metaKey) return ignore;

	if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
		// No suggestions: nothing to highlight. With the list closed (after
		// an Escape or Tab), the first arrow reopens it on the first row.
		if (e.count === 0) return ignore;
		if (!e.open || e.active === null) return { kind: 'move', to: 0 };
		const next = e.key === 'ArrowDown' ? e.active + 1 : e.active - 1;
		// Wrap off both ends.
		return { kind: 'move', to: (next + e.count) % e.count };
	}
	if (e.key === 'Enter') {
		// A highlighted suggestion: pick it (the component prevents the
		// form's native submit). Nothing highlighted: leave the key alone
		// and the form submits as usual.
		return e.open && e.active !== null ? { kind: 'pick' } : ignore;
	}
	if (e.key === 'Escape' || e.key === 'Tab') {
		// Both close the list without picking; with it closed there is
		// nothing to do (Tab keeps its native focus move).
		return e.open ? { kind: 'close' } : ignore;
	}
	return ignore;
}
