// Tab Navigator - Background Script

const MAX_STACK_SIZE = 50;

// NB All global variables get reset to their default values when the workers
// restarts.
let isNavigating = false;
let stateLoaded = false;

// These get persisted to session storage. Service workers are now ephemeral, so
// we use session storage to maintain history across service worker restarts.
let backStack = [];      // Tabs we can jump backward to
let forwardStack = [];   // Tabs we can jump forward to
let lastKnownTab = null; // Current tab

// Save state to session storage (persists during Chrome session only)
async function saveState() {
  try {
    await chrome.storage.session.set({
      backStack: backStack,
      forwardStack: forwardStack,
      lastKnownTab: lastKnownTab
    });
  } catch (error) {
    console.error('Error saving state:', error);
  }
}

// Load state from session storage
async function loadState() {
  try {
    const result = await chrome.storage.session.get(['backStack', 'forwardStack', 'lastKnownTab']);
    backStack = result.backStack || [];
    forwardStack = result.forwardStack || [];
    lastKnownTab = result.lastKnownTab || null;
  } catch (error) {
    console.error('Error loading state:', error);
  } finally {
    stateLoaded = true;
  }
}

// Wait for state to be loaded before proceeding
async function ensureStateLoaded() {
  if (stateLoaded) return;
  await loadState();
}

// Listen for tab activation events (e.g., user clicking a tab)
chrome.tabs.onActivated.addListener(async (activeInfo) => {
  await ensureStateLoaded();
  if (isNavigating) return;  // We're currently using `jumpToStack` to change tabs, so bail

  const tab = await chrome.tabs.get(activeInfo.tabId);
  if (tab.incognito) return;

  // If the last known tab is different from the current target, push it to
  // backStack
  if (lastKnownTab && lastKnownTab.id !== tab.id) {
    // Don't add duplicate of what's already on top of backStack
    if (backStack.length === 0 || backStack[backStack.length - 1].id !== lastKnownTab.id) {
      backStack.push(lastKnownTab);

      // Enforce size limit
      if (backStack.length > MAX_STACK_SIZE) {
        backStack.shift();
      }
    }

    // Clear forward history (new navigation invalidates it)
    forwardStack = [];
  }

  // Update current tab
  lastKnownTab = { id: tab.id, url: tab.url, title: tab.title };
  await saveState();
});

// Core navigation logic shared by jumpBackward and jumpForward
async function jumpToStack(fromStack, toStack) {
  await ensureStateLoaded();

  if (fromStack.length === 0) {
    console.log('No history available');
    return;
  }

  if (!lastKnownTab) return;

  isNavigating = true;
  try {
    // Loop to find valid tab to jump to
    while (fromStack.length > 0) {
      const target = fromStack.pop();

      // Check if tab still exists
      let tab;
      try {
        tab = await chrome.tabs.get(target.id);
      } catch (error) {
        // Tab deleted, continue to next
        await saveState();
        continue;
      }

      // Check if it's a duplicate of current tab
      if (target.id === lastKnownTab.id) {
        await saveState();
        continue;
      }

      // Found valid different tab - navigate to it
      toStack.push(lastKnownTab);
      await chrome.tabs.update(target.id, { active: true });
      const tabWindow = await chrome.windows.get(tab.windowId);
      await chrome.windows.update(tabWindow.id, { focused: true });

      lastKnownTab = target;
      await saveState();
      return;
    }

    // No valid tabs found
    console.log('No valid history available');
    await saveState();
  } finally {
    isNavigating = false;
  }
}

// Jump backward in history
async function jumpBackward() {
  await jumpToStack(backStack, forwardStack);
}

// Jump forward in history
async function jumpForward() {
  await jumpToStack(forwardStack, backStack);
}

// Listen for keyboard shortcuts
chrome.commands.onCommand.addListener((command) => {
  if (command === 'jump-backward') {
    jumpBackward();
  } else if (command === 'jump-forward') {
    jumpForward();
  }
});

// Initialize by loading persisted state, then getting the current tab
async function initialize() {
  await loadState();

  // If we don't have a current tab, set it
  if (!lastKnownTab) {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tabs.length > 0 && !tabs[0].incognito) {
      lastKnownTab = {
        id: tabs[0].id,
        url: tabs[0].url,
        title: tabs[0].title
      };
      await saveState();
    }
  }
}

// Run initialization
initialize();
