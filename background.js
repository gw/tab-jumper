// Tab Navigator - Background Script

// Store the history of tabs
let tabHistory = [];
// Current position in the history
let currentPosition = -1;
// Maximum number of tabs to remember
const MAX_HISTORY_LENGTH = 100;
// Flag to prevent adding tabs when programmatically switching
let isNavigating = false;
// Flag to track if state has been loaded
let stateLoaded = false;

// Save state to session storage (persists during Chrome session only)
async function saveState() {
  try {
    await chrome.storage.session.set({
      tabHistory: tabHistory,
      currentPosition: currentPosition
    });
    console.log('State saved:', { historyLength: tabHistory.length, currentPosition });
  } catch (error) {
    console.error('Error saving state:', error);
  }
}

// Load state from session storage
async function loadState() {
  try {
    const result = await chrome.storage.session.get(['tabHistory', 'currentPosition']);
    if (result.tabHistory && Array.isArray(result.tabHistory)) {
      tabHistory = result.tabHistory;
      currentPosition = result.currentPosition !== undefined ? result.currentPosition : -1;
      console.log('State loaded:', { historyLength: tabHistory.length, currentPosition });
    } else {
      console.log('No saved state found, starting fresh');
    }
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

// Listen for tab activation events
chrome.tabs.onActivated.addListener(async (activeInfo) => {
  // Ensure state is loaded before processing
  await ensureStateLoaded();

  // Skip if we're programmatically navigating
  if (isNavigating) return;

  const tab = await chrome.tabs.get(activeInfo.tabId);

  // Add the tab to history
  await addTabToHistory(tab);
});

// Function to add a tab to the history
async function addTabToHistory(tab) {
  // Skip if the tab is incognito
  if (tab.incognito) return;

  // If we're not at the end of the history, truncate the forward history
  if (currentPosition < tabHistory.length - 1) {
    tabHistory = tabHistory.slice(0, currentPosition + 1);
  }

  // If the history is full, remove the oldest tab
  if (tabHistory.length >= MAX_HISTORY_LENGTH) {
    tabHistory.shift();
    currentPosition--;
  }

  // Add the new tab to history
  tabHistory.push({
    id: tab.id,
    url: tab.url,
    title: tab.title
  });

  // Update current position
  currentPosition = tabHistory.length - 1;
  console.log('tabHistory', tabHistory);

  // Save state to persist across service worker restarts
  await saveState();
}

// Jump backward in history
async function jumpBackward() {
  // Ensure state is loaded before processing
  await ensureStateLoaded();

  console.log('tabHistory', tabHistory);
  if (currentPosition <= 0) {
    console.log('Already at the beginning of history');
    return;
  }

  // Move back in history
  currentPosition--;

  // Try to navigate to the tab, passing 'backward' as direction
  await navigateToTab(tabHistory[currentPosition], 'backward');

  // Save state after navigation
  await saveState();
}

// Jump forward in history
async function jumpForward() {
  // Ensure state is loaded before processing
  await ensureStateLoaded();

  console.log('tabHistory', tabHistory);

  if (currentPosition >= tabHistory.length - 1) {
    console.log('Already at the end of history');
    return;
  }

  // Move forward in history
  currentPosition++;

  // Try to navigate to the tab, passing 'forward' as direction
  await navigateToTab(tabHistory[currentPosition], 'forward');

  // Save state after navigation
  await saveState();
}

// Navigate to a specific tab
async function navigateToTab(tabInfo, direction) {
  // Simplified check for direction - return early if invalid
  if (!direction) {
    console.error('Direction must be a non-empty string');
    return;
  }

  // Set flag to prevent adding this navigation to history
  isNavigating = true;

  try {
    let tab;
    try {
      tab = await chrome.tabs.get(tabInfo.id);
    } catch (error) {
      console.log('Tab no longer exists, removing from history:', tabInfo);

      tabHistory.splice(currentPosition, 1);

      if (direction === 'backward') {
        currentPosition--;

        if (currentPosition < 0) {
          currentPosition = 0;
        }
      } else if (direction === 'forward') {
        if (currentPosition >= tabHistory.length) {
          currentPosition = tabHistory.length - 1;
        }
      }

      // Save state after removing deleted tab
      await saveState();

      if (tabHistory.length > 0) {
        await navigateToTab(tabHistory[currentPosition], direction);
      }
      return;
    }

    // If we reach here, the tab exists - switch to it
    try {
      await chrome.tabs.update(tabInfo.id, { active: true });

      // Also focus the window containing the tab
      const tabWindow = await chrome.windows.get(tab.windowId);
      await chrome.windows.update(tabWindow.id, { focused: true });
    } catch (error) {
      console.error('Error while switching to tab:', error);
      return;
    }
  } finally {
    // Reset the flag
    isNavigating = false;
  }
}

// Listen for keyboard shortcuts
chrome.commands.onCommand.addListener((command) => {
  console.log('Command received:', command);

  if (command === 'jump-backward') {
    jumpBackward();
  } else if (command === 'jump-forward') {
    jumpForward();
  }
});

// Initialize by loading persisted state, then getting the current tab
async function initialize() {
  // Load state first
  await loadState();

  // Then add current tab if history is empty
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tabs.length > 0 && tabHistory.length === 0) {
    await addTabToHistory(tabs[0]);
  }
}

// Run initialization
initialize();
