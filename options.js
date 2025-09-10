// Options page script for AutoFiller extension

// Wait for DOM to load
document.addEventListener('DOMContentLoaded', () => {
  // Initialize options page
  initializeOptions();
});

// Initialize options page functionality
function initializeOptions() {
  // Load saved data
  loadProfileData();
  loadApiConfig();
  loadPrivacySettings();
  
  // Set up event listeners
  document.getElementById('saveProfile').addEventListener('click', saveProfile);
  document.getElementById('testApiKey').addEventListener('click', testApiKey);
}

// Load profile data from storage
function loadProfileData() {
  chrome.storage.local.get(['userProfile'], (result) => {
    if (chrome.runtime.lastError) {
      console.error('Error loading profile data:', chrome.runtime.lastError);
      showStatus('Error loading profile data', 'error');
      return;
    }
    
    const profile = result.userProfile || {};
    
    // Fill personal information
    if (profile.name) {
      document.getElementById('firstName').value = profile.name.first || '';
      document.getElementById('lastName').value = profile.name.last || '';
    }
    
    // Fill contact information
    if (profile.contact) {
      document.getElementById('email').value = profile.contact.email || '';
      document.getElementById('phone').value = profile.contact.phone || '';
      
      if (profile.contact.address) {
        document.getElementById('street').value = profile.contact.address.street || '';
        document.getElementById('city').value = profile.contact.address.city || '';
        document.getElementById('state').value = profile.contact.address.state || '';
        document.getElementById('zip').value = profile.contact.address.zip || '';
        document.getElementById('country').value = profile.contact.address.country || '';
      }
    }
    
    // Fill custom fields
    if (profile.customFields) {
      document.getElementById('customFields').value = JSON.stringify(profile.customFields, null, 2);
    }
  });
}

// Load API configuration from storage
function loadApiConfig() {
  chrome.storage.local.get(['apiKey', 'apiModel'], (result) => {
    if (chrome.runtime.lastError) {
      console.error('Error loading API config:', chrome.runtime.lastError);
      return;
    }
    
    document.getElementById('apiKey').value = result.apiKey || '';
    document.getElementById('apiModel').value = result.apiModel || 'gemini-1.5-flash';
  });
}

// Load privacy settings from storage
function loadPrivacySettings() {
  chrome.storage.local.get(['encryption', 'blockedSites'], (result) => {
    if (chrome.runtime.lastError) {
      console.error('Error loading privacy settings:', chrome.runtime.lastError);
      return;
    }
    
    document.getElementById('encryption').value = result.encryption || 'enabled';
    
    if (result.blockedSites && Array.isArray(result.blockedSites)) {
      document.getElementById('sites').value = result.blockedSites.join('\n');
    }
  });
}

// Save profile data to storage
function saveProfile() {
  try {
    // Get values from form
    const profile = {
      name: {
        first: document.getElementById('firstName').value,
        last: document.getElementById('lastName').value
      },
      contact: {
        email: document.getElementById('email').value,
        phone: document.getElementById('phone').value,
        address: {
          street: document.getElementById('street').value,
          city: document.getElementById('city').value,
          state: document.getElementById('state').value,
          zip: document.getElementById('zip').value,
          country: document.getElementById('country').value
        }
      }
    };
    
    // Parse custom fields
    const customFieldsText = document.getElementById('customFields').value;
    if (customFieldsText.trim()) {
      profile.customFields = JSON.parse(customFieldsText);
    }
    
    // Save to storage
    chrome.storage.local.set({ userProfile: profile }, () => {
      if (chrome.runtime.lastError) {
        console.error('Error saving profile:', chrome.runtime.lastError);
        showStatus('Error saving profile: ' + chrome.runtime.lastError.message, 'error');
        return;
      }
      
      showStatus('Profile saved successfully!', 'success');
    });
  } catch (error) {
    console.error('Error parsing custom fields:', error);
    showStatus('Error parsing custom fields: ' + error.message, 'error');
  }
}

// Test API key
async function testApiKey() {
  const apiKey = document.getElementById('apiKey').value;
  
  if (!apiKey) {
    showStatus('Please enter an API key', 'error');
    return;
  }
  
  // Basic format validation for Google API keys
  if (!apiKey.startsWith('AIza')) {
    showStatus('Invalid API key format. Google API keys typically start with "AIza"', 'error');
    return;
  }
  
  // Check if it's the specific API key from the documentation
  const isDocumentedKey = apiKey === 'AIzaSyAXzrA3cWP30ZZYlC97n9-FqVcJqmCJYuo';
  
  // Show a warning if using the documented key (for security reasons)
  if (isDocumentedKey) {
    if (!confirm('You are using the example API key from the documentation. For security reasons, please use your own API key. Continue testing with this key?')) {
      return;
    }
  }
  
  try {
    // Test the API key with a simple request
    const model = document.getElementById('apiModel').value || 'gemini-1.5-flash';
    
    // Validate that the selected model is supported
    const supportedModels = ['gemini-pro', 'gemini-1.5-flash', 'gemini-1.5-pro', 'gemini-pro-vision'];
    if (!supportedModels.includes(model)) {
      showStatus(`Unsupported model: ${model}. Please select a supported model from the dropdown.`, 'error');
      return;
    }
    
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
    
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        contents: [{
          parts: [{
            text: 'Say "Hello, World!"'
          }]
        }]
      })
    });
    
    if (response.ok) {
      const modelName = getModelDisplayName(model);
      showStatus(`API key validated successfully! Using ${modelName}.`, 'success');
      
      // Save API key and model
      chrome.storage.local.set({ 
        apiKey: apiKey,
        apiModel: model
      }, () => {
        if (chrome.runtime.lastError) {
          console.error('Error saving API key:', chrome.runtime.lastError);
          return;
        }
        
        console.log('API key and model saved');
      });
    } else {
      const errorText = await response.text();
      let errorMessage = `API key validation failed: ${response.status} ${response.statusText}`;
      
      // Provide specific guidance based on error status
      switch (response.status) {
        case 400:
          errorMessage += ' - Bad Request. Please check your API key format.';
          break;
        case 401:
          errorMessage += ' - Unauthorized. The API key is invalid or has expired.';
          break;
        case 403:
          errorMessage += ' - Forbidden. Your API key may not have the required permissions or the Gemini API may not be enabled in your Google Cloud project.';
          break;
        case 404:
          errorMessage += ' - Not Found. The selected model may not exist or is not available. Please select a different model from the dropdown.';
          break;
        case 429:
          errorMessage += ' - Rate Limited. You have exceeded your API quota. Please check your Google Cloud billing settings.';
          break;
        default:
          // Provide specific guidance for the documented API key
          if (isDocumentedKey) {
            errorMessage += '. The example API key may have been disabled. Please get your own API key from Google AI Studio.';
          }
          errorMessage += ` - ${errorText || 'Unknown error occurred.'}`;
      }
      
      showStatus(errorMessage, 'error');
    }
  } catch (error) {
    let errorMessage = `Error testing API key: ${error.message}`;
    
    // Provide network-specific error messages
    if (error instanceof TypeError && error.message.includes('fetch')) {
      errorMessage = 'Network error. Please check your internet connection and firewall settings.';
    }
    
    showStatus(errorMessage, 'error');
  }
}

// Get display name for a model
function getModelDisplayName(model) {
  const modelNames = {
    'gemini-pro': 'Gemini Pro (Legacy)',
    'gemini-1.5-flash': 'Gemini 1.5 Flash',
    'gemini-1.5-pro': 'Gemini 1.5 Pro',
    'gemini-pro-vision': 'Gemini Pro Vision'
  };
  return modelNames[model] || model;
}

// Show status message
function showStatus(message, type) {
  const statusElement = document.getElementById('statusMessage');
  statusElement.textContent = message;
  statusElement.className = 'status status-' + type;
  statusElement.classList.remove('hidden');
  
  // Hide after 5 seconds
  setTimeout(() => {
    statusElement.classList.add('hidden');
  }, 5000);
}