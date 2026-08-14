<p align="center">
  <img src="./icon.png" alt="icon">
</p>
<h1 align="center">Meme Editor</h1>

**Meme Editor** is a [webxdc](https://webxdc.org) app that runs inside **Delta Chat**, letting you caption images and animated GIFs right on your device before you share them:

- 🖼️ **Image or GIF** — pick any image or animated GIF from your device and add captions.
- ✍️ **Text Layers** — add multiple text layers, each styled and positioned individually.
- 🎚️ **Full Styling** — per-layer font, weight, size, color, background (color, opacity, padding, corner radius or full-width strip) and shadow.
- 🎯 **Easy Positioning** — drag text to anywhere on the image, snap to top/middle/bottom, or nudge it with the D-pad.
- 🎞️ **Animated GIFs** — captions are rendered onto every frame, and the output stays an animated GIF.

## Screenshot

![screenshot](./git-assets/screenshot.webp)

## Features

- **Client-side editing** - Images never leave your device; everything runs in your browser with no server
- **Multiple text layers** - Add any number of captions, each with its own style and position
- **Drag, snap & nudge** - Position text by dragging, one-tap top/middle/bottom placement, or 10px D-pad adjustments
- **Animated GIF support** - Text is composited onto every frame of a GIF, with automatic color quantization
- **Progress indicator** - Shows rendering progress while processing GIFs
- **Download or share** - Download the result as PNG/GIF, or send it straight to a chat as a webxdc update

## Development

The app is plain HTML/CSS/JS with no build step. Open `index.html` directly in a browser to develop — outside Delta Chat the "Send to Chat" button is hidden and replaced by a "Download" button, since `webxdc.js` is injected by the Delta Chat runtime.

To test real chat integration, package the folder as a `.zip` file, rename it to `.xdc` and share it in a DeltaChat chat.
