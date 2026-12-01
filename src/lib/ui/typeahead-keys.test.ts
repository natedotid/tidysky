import { describe, expect, it } from 'vitest';

import { typeaheadKeyAction, type TypeaheadKeyEvent } from './typeahead-keys';

function ev(over: Partial<TypeaheadKeyEvent> = {}): TypeaheadKeyEvent {
	return {
		key: 'ArrowDown',
		ctrlKey: false,
		altKey: false,
		metaKey: false,
		open: true,
		count: 5,
		active: null,
		...over
	};
}

describe('typeaheadKeyAction', () => {
	describe('arrows', () => {
		it('ArrowDown reopens a closed list on the first suggestion', () => {
			expect(typeaheadKeyAction(ev({ open: false }))).toEqual({ kind: 'move', to: 0 });
		});
		it('ArrowDown highlights the first suggestion when none is highlighted', () => {
			expect(typeaheadKeyAction(ev())).toEqual({ kind: 'move', to: 0 });
		});
		it('ArrowDown moves to the next suggestion', () => {
			expect(typeaheadKeyAction(ev({ active: 2 }))).toEqual({ kind: 'move', to: 3 });
		});
		it('ArrowDown wraps from the last to the first', () => {
			expect(typeaheadKeyAction(ev({ active: 4 }))).toEqual({ kind: 'move', to: 0 });
		});
		it('ArrowUp reopens a closed list on the first suggestion', () => {
			expect(typeaheadKeyAction(ev({ key: 'ArrowUp', open: false }))).toEqual({
				kind: 'move',
				to: 0
			});
		});
		it('ArrowUp moves to the previous suggestion', () => {
			expect(typeaheadKeyAction(ev({ key: 'ArrowUp', active: 2 }))).toEqual({
				kind: 'move',
				to: 1
			});
		});
		it('ArrowUp wraps from the first to the last', () => {
			expect(typeaheadKeyAction(ev({ key: 'ArrowUp', active: 0 }))).toEqual({
				kind: 'move',
				to: 4
			});
		});
		it('arrows do nothing with no suggestions', () => {
			expect(typeaheadKeyAction(ev({ count: 0 }))).toEqual({ kind: 'ignore' });
			expect(typeaheadKeyAction(ev({ key: 'ArrowUp', count: 0 }))).toEqual({ kind: 'ignore' });
		});
	});

	describe('Enter', () => {
		it('picks the highlighted suggestion', () => {
			expect(typeaheadKeyAction(ev({ key: 'Enter', active: 1 }))).toEqual({ kind: 'pick' });
		});
		it('does nothing without a highlight, so the form submits as usual', () => {
			expect(typeaheadKeyAction(ev({ key: 'Enter' }))).toEqual({ kind: 'ignore' });
		});
		it('does nothing with the list closed', () => {
			expect(typeaheadKeyAction(ev({ key: 'Enter', open: false, active: 1 }))).toEqual({
				kind: 'ignore'
			});
		});
	});

	describe('Escape and Tab', () => {
		it('Escape closes the list', () => {
			expect(typeaheadKeyAction(ev({ key: 'Escape', active: 2 }))).toEqual({ kind: 'close' });
		});
		it('Tab closes the list without picking', () => {
			expect(typeaheadKeyAction(ev({ key: 'Tab', active: 2 }))).toEqual({ kind: 'close' });
		});
		it('Escape and Tab do nothing with the list closed', () => {
			expect(typeaheadKeyAction(ev({ key: 'Escape', open: false }))).toEqual({ kind: 'ignore' });
			expect(typeaheadKeyAction(ev({ key: 'Tab', open: false }))).toEqual({ kind: 'ignore' });
		});
	});

	it('leaves modifier combos to the browser', () => {
		expect(typeaheadKeyAction(ev({ key: 'Enter', active: 1, ctrlKey: true }))).toEqual({
			kind: 'ignore'
		});
		expect(typeaheadKeyAction(ev({ key: 'ArrowDown', altKey: true }))).toEqual({ kind: 'ignore' });
		expect(typeaheadKeyAction(ev({ key: 'Escape', metaKey: true }))).toEqual({ kind: 'ignore' });
	});

	it('leaves typing keys alone', () => {
		expect(typeaheadKeyAction(ev({ key: 'a' }))).toEqual({ kind: 'ignore' });
		expect(typeaheadKeyAction(ev({ key: 'Backspace' }))).toEqual({ kind: 'ignore' });
	});
});
