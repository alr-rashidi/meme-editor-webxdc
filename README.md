<p align="center">
  <img src="./icon.png" alt="icon">
</p>
<h1 align="center">Meme Editor</h1>

**Meme Editor** is a [webxdc](https://webxdc.org) app that runs inside **Delta Chat**, letting you caption images and animated GIFs right on your device before you share them:

- 🖼️ **Image or GIF** — pick any image or animated GIF from your device and add captions.
- ✍️ **Multiple text layers** — add any number of captions, each with its own style and position.
- 🎚️ **Full styling** — per-layer font, weight, size, color, background (color, opacity, padding, corner radius or full-width strip) and shadow.
- 🎯 **Easy positioning** — drag text to anywhere on the image, snap to top/middle/bottom, or nudge it 10px at a time with the D-pad.
- 📦 **Client-side editing** — images never leave your device; everything runs in your browser with no server.
- ⏳ **Progress indicator** — shows rendering progress while processing GIFs.
- ⬇️ **Download or share** — download the result as PNG/GIF, or send it straight to a chat as a webxdc update.

## Screenshot

![screenshot](./git-assets/screenshot.webp)

## Development

The app is plain HTML/CSS/JS with no build step. Open `index.html` directly in a browser to develop — outside Delta Chat the "Send to Chat" button is hidden and replaced by a "Download" button, since `webxdc.js` is injected by the Delta Chat runtime.

To test real chat integration, you have two options:
1. Run /git-assets/make-xdc.sh and it will create /temp/app.xdc
2. Package the app directory into a `.zip` archive, rename the extension to `.xdc`, and send it into any supported messenger(like DeltaChat).
