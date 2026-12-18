<script lang="ts">
	interface Props {
		/** The page's own <title> text, word for word. */
		title: string;
		/** The page's own meta description, word for word. */
		description: string;
		/** The page's path on tidysky.io, e.g. "/methodology". */
		path: string;
	}

	let { title, description, path }: Props = $props();
</script>

<!--
	The link preview tags (Open Graph and Twitter cards) the three public
	pages share, so a shared link shows the same card everywhere. og:url is
	the page's own canonical URL: the site serves /methodology and /privacy
	as flat files (methodology.html, privacy.html), so those URLs carry no
	trailing slash. No other page carries these tags: the app pages need a
	sign-in and are never shared as links.
-->
<svelte:head>
	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
	<meta property="og:url" content={`https://tidysky.io${path}`} />
	<meta property="og:image" content="https://tidysky.io/icons/og.png?v=2" />
	<meta property="og:type" content="website" />
	<meta name="twitter:card" content="summary_large_image" />
</svelte:head>
