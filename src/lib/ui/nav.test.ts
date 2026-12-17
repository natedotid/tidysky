import { describe, expect, it } from 'vitest';

import { isCurrent } from './nav';

describe('isCurrent', () => {
	it('an exact path is current', () => {
		expect(isCurrent('/lists', '/lists')).toBe(true);
	});
	it('a nested path is current', () => {
		expect(isCurrent('/lists/3mnoqtpfqgs2z', '/lists')).toBe(true);
	});
	it('a sibling sharing the prefix is not current', () => {
		expect(isCurrent('/lists-old', '/lists')).toBe(false);
	});
	it('a different route is not current', () => {
		expect(isCurrent('/settings', '/lists')).toBe(false);
	});
	it('the root is only current for the root', () => {
		expect(isCurrent('/', '/')).toBe(true);
		expect(isCurrent('/insights', '/')).toBe(false);
	});
	it('a deeper nesting is still current', () => {
		expect(isCurrent('/cleanup/undo/123', '/cleanup')).toBe(true);
	});
});
