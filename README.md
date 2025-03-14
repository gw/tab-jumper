# Tab Navigator Chrome Extension - Installation Instructions

## Overview
Tab Navigator is a Chrome extension that lets you jump backward and forward through your most recently viewed tabs, similar to Vim's "in" and "out" functionality. The extension maintains a history of your tab navigation and provides keyboard shortcuts to move through this history.

## Features
- Tracks up to 50 most recently viewed tabs
- Keyboard shortcuts for navigation:
  - `Ctrl+9`: Jump to the previous tab in history
  - `Ctrl+0`: Jump to the next tab in history
- Automatically skips closed tabs
- Distinguishes between multiple tabs with the same URL

## Installation Instructions

1. **Extract the zip file**
   - Save the `tab-navigator-extension.zip` file to your computer
   - Extract the contents to a folder (e.g., "tab-navigator-extension")

2. **Load the extension in Chrome**
   - Open Chrome and navigate to `chrome://extensions/`
   - Enable "Developer mode" by toggling the switch in the top-right corner
   - Click the "Load unpacked" button
   - Select the extracted "tab-navigator-extension" folder
   - The extension should now appear in your extensions list with the "TN" icon

3. **Verify installation**
   - You should see the Tab Navigator extension icon in your Chrome toolbar
   - The extension will automatically start tracking your tab navigation

## Using the Extension

- Navigate between tabs as you normally would
- When you want to go back to a previously viewed tab, press `Ctrl+9`
- To move forward in your tab history, press `Ctrl+0`
- The extension will automatically skip tabs that have been closed

## Troubleshooting

If the keyboard shortcuts don't work:
1. Go to `chrome://extensions/shortcuts`
2. Find "Tab Navigator" in the list
3. Ensure the shortcuts are set to `Ctrl+9` and `Ctrl+0`
4. If there are conflicts, you can set different keyboard shortcuts

## How It Works

The extension keeps track of tabs you visit in chronological order. When you use the keyboard shortcuts, it navigates through this history. If a tab has been closed, it's automatically removed from the history. The extension remembers specific tab instances rather than just URLs, so it can distinguish between multiple tabs that have the same URL.
