<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';

	import LogoMark from './LogoMark.svelte';
	import { isCurrent } from './nav';

	/** The navigation items in order: where each link goes, and the word it shows. */
	const items = [
		{ href: '/insights', label: 'Insights' },
		{ href: '/cleanup', label: 'Clean up' },
		{ href: '/lists', label: 'Lists' },
		{ href: '/settings', label: 'Settings' }
	] as const;

	const pathname = $derived(page.url.pathname);
</script>

<!--
	The wide-screen navigation, shown from 768px up in place of the tab bar
	(which hides at the same breakpoint). Deliberately not sticky: it scrolls
	apart with the page, so the virtualized Clean up list, the keyboard
	shortcuts' scroll-into-view and the selection bar all behave exactly as
	they do on the tab bar layout.
-->
<header class="site-header">
	<div class="inner">
		<!-- The mark is decorative inside the link: the link's own accessible
		     name carries the meaning, so the svg is hidden from assistive tech. -->
		<a class="brand" href={resolve('/insights')} aria-label="TidySky, Insights">
			<span aria-hidden="true"><LogoMark size={28} /></span>
			<span class="wordmark">TidySky</span>
		</a>
		<nav aria-label="Main">
			{#each items as item (item.href)}
				<a
					href={resolve(item.href)}
					class="nav-link"
					class:active={isCurrent(pathname, item.href)}
					aria-current={isCurrent(pathname, item.href) ? 'page' : undefined}
				>
					{item.label}
				</a>
			{/each}
		</nav>
	</div>
</header>

<style>
	/* Hidden below the breakpoint, where the tab bar is the navigation.
	   display:none also removes it from the accessibility tree, so only one
	   "Main" nav is ever exposed. Keep the 768px in sync with the media
	   queries in TabBar.svelte and tokens.css. */
	.site-header {
		display: none;
	}

	@media (min-width: 768px) {
		.site-header {
			display: block;
			background: var(--color-surface);
			border-bottom: 1px solid var(--color-border);
		}

		/* The same width and side padding as the .page content column, so
		   the header's left edge lines up with the page headings. */
		.inner {
			display: flex;
			align-items: center;
			justify-content: space-between;
			gap: var(--space-md);
			max-width: var(--page-max);
			margin: 0 auto;
			padding: 0 var(--space-md);
		}

		.brand {
			display: inline-flex;
			align-items: center;
			gap: var(--space-sm);
			min-height: var(--tap);
			color: var(--color-text);
			text-decoration: none;
		}

		nav {
			display: flex;
			align-items: center;
			gap: var(--space-xs);
		}

		.nav-link {
			position: relative;
			display: inline-flex;
			align-items: center;
			min-height: var(--tap);
			padding: 0 var(--space-sm);
			color: var(--color-text-muted);
			font-size: var(--text-sm);
			text-decoration: none;
		}

		/* The scoped rule above outranks base.css's a:hover, so the hover
		   color is restated here. */
		.nav-link:hover {
			color: var(--color-link-hover);
		}

		.nav-link.active {
			color: var(--color-text);
			font-weight: 600;
		}

		/* The current link's bar sits along the header's bottom edge,
		   echoing the tab bar's indicator, only as wide as the word. */
		.nav-link.active::after {
			content: '';
			position: absolute;
			left: var(--space-sm);
			right: var(--space-sm);
			bottom: 0;
			height: 3px;
			background: var(--color-accent);
		}
	}
</style>
