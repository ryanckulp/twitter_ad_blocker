// Hide X.com Ads: finds promoted posts, trends and accounts and hides them.
//
// X serves two web clients, and this script handles both:
//   - legacy client: posts are article[data-testid="tweet"], icons are inline SVG paths
//   - new client (rolling out since late 2026): posts are [role="article"][data-href] rows in a
//     virtualized li[data-index] list, and icons are <svg data-icon="icon-…"> sprites
//
// Matches are flagged with HIDDEN_ATTR and hidden by content.css. They are not removed: X's React
// code owns these nodes, and taking them out from under it can break the timeline.
(() => {
  'use strict';

  const HIDDEN_ATTR = 'data-hide-x-ads';

  // Set to true to also hide "Who to follow" suggestions. Note this also hides some replies.
  const HIDE_WHO_TO_FOLLOW = false;

  const POST = 'article[data-testid="tweet"], [role="article"][data-href]';
  const QUOTED_POST = '[data-slot="embedded-tweet-frame"]';
  const PROMOTED_PLACEMENT = '[data-testid="placementTracking"]'; // legacy client: wraps every ad

  // Text written by users, or belonging to a quoted post, is never treated as an ad label
  const NOT_A_LABEL = [
    POST, QUOTED_POST,
    '[data-testid="tweetText"]', '[data-testid="User-Name"]', // legacy client
    '[id$="-text"]', '[id$="-author"]', // new client
  ].join(', ');

  // Labels that mark a post as an ad. The legacy client's "Ad" is English-only;
  // other languages are caught by the icon and structure checks below.
  const AD_LABELS = new Set(['Ad', 'Promoted Tweet', 'プロモツイート']);

  // New client: link cards on ads read "Ad from <domain>" instead of "From <domain>"
  const AD_FROM_LABELS = [
    'Ad from {url}', 'Ad mula sa {url}', 'Advertentie van {url}', 'Annonce de {url}', 'Annonce fra {url}',
    'Annons från {url}', 'Annonse fra {url}', 'Annuncio da {url}', 'Anunci de {url}', 'Anuncio de {url}',
    'Anúncio de {url}', 'Anzeige von {url}', 'Hirdetés innen: {url}', 'Iklan dari {url}', 'Iklan daripada {url}',
    'Mainos osoitteesta {url}', 'Oglas od {url}', 'Quảng cáo từ {url}', 'Reclamă de la {url}', 'Reklama od {url}',
    'Reklama z {url}', 'Διαφήμιση από {url}', 'Оглас од {url}', 'Реклама від {url}', 'Реклама от {url}',
    'מודעה מ-{url}', 'إعلان من {url}', 'تبلیغ از {url}', 'โฆษณาจาก {url}', '{url} adresinden reklam',
    '{url} कडून जाहिरात', '{url} से विज्ञापन', '{url} থেকে বিজ্ঞাপন', '{url} માંથી જાહેરાત', '{url} இலிருந்து விளம்பரம்',
    '{url} ನಿಂದ ಜಾಹೀರಾತು', '{url} からの広告', '{url}의 광고', '來自 {url} 的廣告', '来自 {url} 的广告',
  ].map(label => new RegExp(`^${label.split('{url}').map(escapeRegExp).join('\\S+\\.\\S+')}$`, 'u'));

  // Legacy client icons, and the closest container to hide for each match (first one found wins)
  const ICON_PATHS = [
    // promoted (trends, accounts, posts)
    'M20.75 2H3.25C2.007 2 1 3.007 1 4.25v15.5C1 20.993 2.007 22 3.25 22h17.5c1.243 0 2.25-1.007 2.25-2.25V4.25C23 3.007 21.993 2 20.75 2zM17.5 13.504c0 .483-.392.875-.875.875s-.875-.393-.875-.876V9.967l-7.547 7.546c-.17.17-.395.256-.62.256s-.447-.086-.618-.257c-.342-.342-.342-.896 0-1.237l7.547-7.547h-3.54c-.482 0-.874-.393-.874-.876s.392-.875.875-.875h5.65c.483 0 .875.39.875.874v5.65z',
    // promoted by
    'M19.498 3h-15c-1.381 0-2.5 1.12-2.5 2.5v13c0 1.38 1.119 2.5 2.5 2.5h15c1.381 0 2.5-1.12 2.5-2.5v-13c0-1.38-1.119-2.5-2.5-2.5zm-3.502 12h-2v-3.59l-5.293 5.3-1.414-1.42L12.581 10H8.996V8h7v7z',
    // "You might like" suggested articles
    'M12 1.75c-5.11 0-9.25 4.14-9.25 9.25 0 4.77 3.61 8.7 8.25 9.2v2.96l1.15-.17c1.88-.29 4.11-1.56 5.87-3.5 1.79-1.96 3.17-4.69 3.23-7.97.09-5.54-4.14-9.77-9.25-9.77zM13 14H9v-2h4v2zm2-4H9V8h6v2z',
    // "Who to follow"
    ...(HIDE_WHO_TO_FOLLOW ? ['M17.863 13.44c1.477 1.58 2.366 3.8 2.632 6.46l.11 1.1H3.395l.11-1.1c.266-2.66 1.155-4.88 2.632-6.46C7.627 11.85 9.648 11 12 11s4.373.85 5.863 2.44zM12 2C9.791 2 8 3.79 8 6s1.791 4 4 4 4-1.79 4-4-1.791-4-4-4z'] : []),
  ];
  const ICON = ICON_PATHS.map(d => `svg path[d="${d}"]`).join(', ');
  const ICON_CONTAINERS = [PROMOTED_PLACEMENT, '[data-testid="trend"]', '[data-testid="UserCell"]', 'article[data-testid="tweet"]'];

  let hiddenCount = 0;
  let scanQueued = false;

  function escapeRegExp(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  // Drops bidi marks X puts around domains in right-to-left languages, and collapses whitespace
  function normalize(text) {
    return text.replace(/[‎‏‪-‮⁦-⁩]/g, '').replace(/\s+/g, ' ').trim();
  }

  function ownedBy(el, post) {
    const quoted = el.closest(QUOTED_POST);
    return el.closest(POST) === post && !(quoted && post.contains(quoted));
  }

  // New client: each post is aria-labelledby "<id>-promoted", an element that only exists on ads
  function hasPromotedLabel(post) {
    return (post.getAttribute('aria-labelledby') || '').split(/\s+/).some(id => {
      if (!id.endsWith('-promoted')) return false;
      const label = document.getElementById(id);
      return Boolean(label && (label.textContent.trim() || label.querySelector('svg')));
    });
  }

  // New client: the "Ad" disclosure is a link to the advertiser right before the More button
  function hasDisclosureLink(post) {
    return Array.from(post.querySelectorAll('button use[href="#icon-more-dots-hor"]')).some(icon => {
      const link = icon.closest('button').previousElementSibling;
      return link !== null && link.matches('a[href]') && /^\/\w{1,20}$/.test(link.getAttribute('href')) && ownedBy(link, post);
    });
  }

  // New client: boosted posts carry a rocket badge at the top of the post
  function hasBoostBadge(post) {
    return Array.from(post.querySelectorAll('article > :is(span, button) [data-icon="icon-rocket"]')).some(icon => ownedBy(icon, post));
  }

  function hasAdLabel(post) {
    const walker = document.createTreeWalker(post, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode: node => node.nodeType === Node.TEXT_NODE ? NodeFilter.FILTER_ACCEPT
        : node.matches(NOT_A_LABEL) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP,
    });
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (node.nodeValue.length > 200) continue;
      const text = normalize(node.nodeValue);
      if (AD_LABELS.has(text) || AD_FROM_LABELS.some(label => label.test(text))) return true;
    }
    return false;
  }

  function isAd(post) {
    return post.closest(PROMOTED_PLACEMENT) !== null ||
      hasPromotedLabel(post) || hasDisclosureLink(post) || hasBoostBadge(post) || hasAdLabel(post);
  }

  // `key` identifies what was hidden, so an element X later reuses for other content is shown again
  function hide(el, key = '') {
    if (el.getAttribute(HIDDEN_ATTR) === key) return;
    el.setAttribute(HIDDEN_ATTR, key);
    hiddenCount += 1;
  }

  function scan() {
    scanQueued = false;
    const before = hiddenCount;

    for (const post of document.querySelectorAll(POST)) {
      if (post.parentElement && post.parentElement.closest(POST)) continue; // quoted posts go with their parent
      const key = post.getAttribute('data-href') || '';
      if (post.hasAttribute(HIDDEN_ATTR)) {
        if (post.getAttribute(HIDDEN_ATTR) === key) continue;
        post.removeAttribute(HIDDEN_ATTR);
      }
      if (post.closest(`[${HIDDEN_ATTR}]`)) continue;
      if (isAd(post)) hide(post.closest(PROMOTED_PLACEMENT) || post, key);
    }

    for (const icon of document.querySelectorAll(ICON)) {
      if (icon.closest(`[${HIDDEN_ATTR}]`)) continue;
      const container = ICON_CONTAINERS.map(selector => icon.closest(selector)).find(Boolean);
      if (container) hide(container);
    }

    if (hiddenCount !== before) console.log(`[Hide X Ads] ${hiddenCount} hidden on this page`);
  }

  function queueScan() {
    if (scanQueued) return;
    scanQueued = true;
    requestAnimationFrame(scan);
  }

  // X renders the timeline (and lazy-loads ad labels) long after page load, and in several
  // scrolling containers, so re-check whenever the page changes, at most once per frame.
  new MutationObserver(queueScan).observe(document.documentElement, {childList: true, subtree: true, characterData: true});
  scan();
})();
