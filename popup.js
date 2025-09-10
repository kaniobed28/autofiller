// Popup script for AutoFiller extension

// Wait for DOM to load
document.addEventListener('DOMContentLoaded', () => {
  // Initialize popup
  initializePopup();
});

// Initialize popup functionality
function initializePopup() {
  // Set up event listeners
  document.getElementById('autoFillToggle').addEventListener('change', handleToggleChange);
  document.getElementById('fillCurrentForm').addEventListener('click', handleFillCurrentForm);
  document.getElementById('customData').addEventListener('click', handleCustomData);
  document.getElementById('manageProfile').addEventListener('click', handleManageProfile);
  document.getElementById('settings').addEventListener('click', handleSettings);
  
  // Load saved settings
  loadSettings();
  
  // Check API connection status
  checkApiStatus();
}

// Handle toggle change
function handleToggleChange(event) {
  const isEnabled = event.target.checked;
  
  // Save setting
  chrome.storage.local.set({ autoFillEnabled: isEnabled }, () => {
    console.log('Auto-fill setting saved:', isEnabled);
  });
}

// Handle fill current form button
function handleFillCurrentForm() {
  // Get active tab
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const activeTab = tabs[0];
    
    // Send message to content script to fill form
    chrome.tabs.sendMessage(activeTab.id, { action: 'fillCurrentForm' }, (response) => {
      if (chrome.runtime.lastError) {
        console.error('Error sending message to content script:', chrome.runtime.lastError);
        return;
      }
      
      if (response && response.success) {
        console.log('Form filled successfully');
      } else {
        console.error('Error filling form:', response ? response.error : 'Unknown error');
      }
    });
  });
}

// Handle custom data button
function handleCustomData() {
  // Open options page to custom data section
  chrome.runtime.openOptionsPage();
}

// Handle manage profile button
function handleManageProfile() {
  // Open options page to profile section
  chrome.runtime.openOptionsPage();
}

// Handle settings button
function handleSettings() {
  // Open options page
  chrome.runtime.openOptionsPage();
}

// Load saved settings
function loadSettings() {
  chrome.storage.local.get(['autoFillEnabled'], (result) => {
    if (chrome.runtime.lastError) {
      console.error('Error loading settings:', chrome.runtime.lastError);
      return;
    }
    
    // Set toggle state
    document.getElementById('autoFillToggle').checked = result.autoFillEnabled !== false;
  });
}

// Check API connection status
async function checkApiStatus() {
  try {
    // Get API key from storage
    const result = await new Promise((resolve, reject) => {
      chrome.storage.local.get(['apiKey'], (result) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
        } else {
          resolve(result);
        }
      });
    });
    
    const apiKey = result.apiKey;
    
    if (apiKey) {
      // Update UI to show connected status
      document.getElementById('statusIndicator').className = 'status-indicator status-connected';
      document.getElementById('statusText').textContent = 'Connected to Gemini API';
    } else {
      // Update UI to show disconnected status
      document.getElementById('statusIndicator').className = 'status-indicator status-disconnected';
      document.getElementById('statusText').innerHTML = 'API key not configured <a href="#" id="configureApiKey">(Configure)</a>';
      
      // Add event listener to the configure link
      document.getElementById('configureApiKey').addEventListener('click', (e) => {
        e.preventDefault();
        chrome.runtime.openOptionsPage();
      });
    }
  } catch (error) {
    console.error('Error checking API status:', error);
    // Update UI to show error status
    document.getElementById('statusIndicator').className = 'status-indicator status-disconnected';
    document.getElementById('statusText').innerHTML = 'Connection error <a href="#" id="configureApiKey">(Configure)</a>';
    
    // Add event listener to the configure link
    document.getElementById('configureApiKey').addEventListener('click', (e) => {
      e.preventDefault();
      chrome.runtime.openOptionsPage();
    });
  }
}