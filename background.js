// Tab Navigator - Background Script

// Store the history of tabs
let tabHistory = [];
// Current position in the history
let currentPosition = -1;
// Maximum number of tabs to remember
const MAX_HISTORY_LENGTH = 50;
// Flag to prevent adding tabs when programmatically switching
let isNavigating = false;

// Listen for tab activation events
chrome.tabs.onActivated.addListener(async (activeInfo) => {
  // Skip if we're programmatically navigating
  if (isNavigating) return;

  const tab = await chrome.tabs.get(activeInfo.tabId);

  // Add the tab to history
  addTabToHistory(tab);
});

// Function to add a tab to the history
function addTabToHistory(tab) {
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

  // If the new tab is the same as the previous tab, don't add it to history
  // Avoids having a bunch of A/B/A/B tabs in the history when you're manually switching between them
  if (tabHistory[currentPosition - 1] && tabHistory[currentPosition - 1].id === tab.id) {
    return;
  }

  // Add the new tab to history
  tabHistory.push({
    id: tab.id,
    url: tab.url,
    title: tab.title
  });

  // Update current position
  currentPosition = tabHistory.length - 1;

  // For debugging
  console.log('Tab history updated:', tabHistory);
  console.log('Current position:', currentPosition);
}

// Jump backward in history
async function jumpBackward() {
  if (currentPosition <= 0) {
    console.log('Already at the beginning of history');
    return;
  }

  // Move back in history
  currentPosition--;

  // Try to navigate to the tab, passing 'backward' as direction
  await navigateToTab(tabHistory[currentPosition], 'backward');
}

// Jump forward in history
async function jumpForward() {
  if (currentPosition >= tabHistory.length - 1) {
    console.log('Already at the end of history');
    return;
  }

  // Move forward in history
  currentPosition++;

  // Try to navigate to the tab, passing 'forward' as direction
  await navigateToTab(tabHistory[currentPosition], 'forward');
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

// Initialize by getting the current tab
chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
  if (tabs.length > 0) {
    addTabToHistory(tabs[0]);
  }
});

// Listen for tab removal to clean up history
chrome.tabs.onRemoved.addListener((tabId) => {
  // Remove all instances of this tab from history
  const originalLength = tabHistory.length;
  tabHistory = tabHistory.filter(tab => tab.id !== tabId);

  // Adjust current position if necessary
  if (tabHistory.length < originalLength && currentPosition >= tabHistory.length) {
    currentPosition = tabHistory.length - 1;
  }
});
