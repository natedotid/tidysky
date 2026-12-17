/**
 * The "is this nav item the current one?" rule, shared by the tab bar and
 * the header: the current URL is the item's own path or anything nested
 * under it. A sibling that merely shares a prefix (like /lists-old next to
 * /lists) is not current, because the nested test requires a slash.
 */
export function isCurrent(pathname: string, href: string): boolean {
	return pathname === href || pathname.startsWith(`${href}/`);
}
