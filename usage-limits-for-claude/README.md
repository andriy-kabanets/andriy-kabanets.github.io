# Usage & Limits for Claude

A small Chrome extension that shows your **Claude plan limits** in the toolbar, so you don't have to open *Settings → Usage* to check them.

![The popup with session and weekly limits, pace forecast and 24-hour chart](screenshot.png)

## Features

- **Badge:** % of your 5-hour session left, in green, orange or red
- **Popup:** session and weekly limits with their reset times
- **Pace forecast:** whether you will reach the limit before it resets, and when
- **24-hour chart:** session and weekly usage over the last day, with exact values on hover
- **Alerts:** a desktop notification when a limit passes your threshold (80% by default)

## Install

**Chrome Web Store:** in review, link coming soon.

**Manually:**

1. [Download this repository as a ZIP](https://github.com/andriy-kabanets/andriy-kabanets.github.io/archive/refs/heads/main.zip) and unpack it
2. Open `chrome://extensions` and turn on **Developer mode**
3. Click **Load unpacked** and select the folder `usage-limits-for-claude/extension`
4. Sign in to claude.ai in the same Chrome profile

## Privacy

The extension reads the usage figures claude.ai already shows you, through the session open in your browser. There are no servers, analytics or tracking, and the data stays in your browser. The code is about 300 lines of plain JavaScript with no dependencies. [Privacy policy](https://andriy-kabanets.github.io/usage-limits-for-claude/privacy.html)

## How it works

claude.ai returns your plan usage as JSON: a percentage used and a reset time for each limit. The extension asks for it every 5 minutes (you can change this). The forecast assumes that your average rate since the window started continues until the reset.

This endpoint is undocumented and may change. If the badge shows `!`, please [open an issue](https://github.com/andriy-kabanets/andriy-kabanets.github.io/issues).

## License

MIT. Unofficial tool, not affiliated with, endorsed by or sponsored by Anthropic. "Claude" is a trademark of Anthropic, PBC.
