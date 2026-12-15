## Twitter / X.com Ad Blocker

Free browser extension that hides promoted posts while you browse X.com (formerly Twitter).

No signup, and it doesn't track anything you do.

**What it hides**

- Promoted posts, including link-card ads labelled "Ad from ‹domain›" and boosted posts
- Promoted trends ("What's happening") and promoted accounts ("Who to follow")
- Suggested articles ("You might like")
- Premium upsells, in any language: the sidebar cards ("Subscribe to Premium", "Upgrade to Premium+") and prompts like "Get Reply Boost with Premium"

Promoted posts are hidden on both versions of X's website: the legacy one and the new one X began rolling out in late 2026. Detection works in [all languages](https://github.com/ryanckulp/twitter_ad_blocker/pull/18) because it relies on X's icons and page structure, not only on English text.

To also hide all "Who to follow" suggestions, set `HIDE_WHO_TO_FOLLOW` to `true` in `content.js` (this also hides some replies).

**Supported Browsers**

- [Chrome](https://chrome.google.com/webstore/detail/hide-twitter-ads-block-pr/bapmhjebfdbdpjjfafnkfidijkjlkakf?hl=en)
- [Microsoft Edge](https://microsoftedge.microsoft.com/addons/detail/hide-twitter-ads-block-/cmnfoolkmkhjkjppnnijolhblhkefmck)

### Development

There's no build step.

1. Open `chrome://extensions`, turn on Developer mode, and click **Load unpacked** on this folder.
2. Browse X.com. The console logs `[Hide X Ads] N hidden on this page` whenever something is hidden.

To run the tests, serve the repo with `python3 -m http.server 8000` and open http://localhost:8000/test/. The page mimics both versions of X's markup and shows PASS or FAIL for each case. Add a case there whenever X changes how ads look.

### Releasing

1. Bump `version` in `manifest.json`.
2. Zip the extension: `zip -r hide-x-ads.zip manifest.json background.js content.js content.css img`
3. Upload the zip to the Chrome Web Store and Edge Add-ons dashboards.
