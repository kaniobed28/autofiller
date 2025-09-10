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
  loadCustomData();
  
  // Set up event listeners
  document.getElementById('saveProfile').addEventListener('click', saveProfile);
  document.getElementById('testApiKey').addEventListener('click', testApiKey);
  
  // Set up event listeners for custom data transformation
  document.getElementById('transformData').addEventListener('click', transformCustomData);
  document.getElementById('clearData').addEventListener('click', clearCustomData);
  document.getElementById('useForFilling').addEventListener('click', useForFormFilling);
  document.getElementById('saveToProfile').addEventListener('click', saveToProfile);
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

// Load custom data from storage
function loadCustomData() {
  chrome.storage.local.get(['customData'], (result) => {
    if (chrome.runtime.lastError) {
      console.error('Error loading custom data:', chrome.runtime.lastError);
      return;
    }
    
    if (result.customData) {
      document.getElementById('customData').value = result.customData;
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

// Show transformation status message
function showTransformationStatus(message, type) {
  const statusElement = document.getElementById('transformationStatus');
  statusElement.textContent = message;
  statusElement.className = 'status status-' + type;
  statusElement.classList.remove('hidden');
  
  // Hide after 5 seconds
  setTimeout(() => {
    statusElement.classList.add('hidden');
  }, 5000);
}

// Transform custom data using AI
async function transformCustomData() {
  const customData = document.getElementById('customData').value;
  
  if (!customData.trim()) {
    showTransformationStatus('Please enter some data to transform', 'error');
    return;
  }
  
  try {
    // Show loading status
    showTransformationStatus('Transforming data with AI...', 'success');
    document.getElementById('transformData').disabled = true;
    
    // Save custom data to storage
    chrome.storage.local.set({ customData: customData }, () => {
      if (chrome.runtime.lastError) {
        console.error('Error saving custom data:', chrome.runtime.lastError);
      }
    });
    
    // Send message to background script to transform data
    const response = await chrome.runtime.sendMessage({
      action: 'transformCustomData',
      data: customData
    });
    
    if (response.success) {
      // Display transformed data
      document.getElementById('dataPreview').textContent = JSON.stringify(response.data, null, 2);
      showTransformationStatus('Data transformed successfully!', 'success');
      
      // Save transformed data to storage
      chrome.storage.local.set({ transformedData: response.data }, () => {
        if (chrome.runtime.lastError) {
          console.error('Error saving transformed data:', chrome.runtime.lastError);
        }
      });
      
      // Automatically update the profile with transformed data
      updateProfileWithTransformedData(response.data);
    } else {
      showTransformationStatus('Error transforming data: ' + response.error, 'error');
    }
  } catch (error) {
    console.error('Error transforming custom data:', error);
    showTransformationStatus('Error transforming data: ' + error.message, 'error');
  } finally {
    document.getElementById('transformData').disabled = false;
  }
}

// Clear custom data
function clearCustomData() {
  document.getElementById('customData').value = '';
  document.getElementById('dataPreview').textContent = '';
  
  // Clear from storage
  chrome.storage.local.remove(['customData', 'transformedData'], () => {
    if (chrome.runtime.lastError) {
      console.error('Error clearing custom data:', chrome.runtime.lastError);
    }
  });
  
  showTransformationStatus('Data cleared', 'success');
}

// Use transformed data for form filling
function useForFormFilling() {
  showTransformationStatus('Data automatically saved to profile and ready for form filling!', 'success');
}

// Save transformed data to profile
function saveToProfile() {
  showTransformationStatus('Profile automatically updated with transformed data!', 'success');
}

// Update profile with transformed data
function updateProfileWithTransformedData(transformedData) {
  // Get current profile
  chrome.storage.local.get(['userProfile'], (profileResult) => {
    if (chrome.runtime.lastError) {
      console.error('Error loading profile data:', chrome.runtime.lastError);
      showTransformationStatus('Error loading profile data', 'error');
      return;
    }
    
    const profile = profileResult.userProfile || {};
    
    // Initialize profile sections if they don't exist
    if (!profile.name) profile.name = {};
    if (!profile.contact) profile.contact = {};
    if (!profile.contact.address) profile.contact.address = {};
    
    // Map transformed data to profile structure
    if (transformedData.firstName) profile.name.first = transformedData.firstName;
    if (transformedData.lastName) profile.name.last = transformedData.lastName;
    if (transformedData.email) profile.contact.email = transformedData.email;
    if (transformedData.phone) profile.contact.phone = transformedData.phone;
    if (transformedData.address) profile.contact.address.street = transformedData.address;
    if (transformedData.city) profile.contact.address.city = transformedData.city;
    if (transformedData.state) profile.contact.address.state = transformedData.state;
    if (transformedData.zip) profile.contact.address.zip = transformedData.zip;
    if (transformedData.country) profile.contact.address.country = transformedData.country;
    
    // Save updated profile
    chrome.storage.local.set({ userProfile: profile }, () => {
      if (chrome.runtime.lastError) {
        console.error('Error saving profile:', chrome.runtime.lastError);
        showTransformationStatus('Error saving to profile: ' + chrome.runtime.lastError.message, 'error');
        return;
      }
      
      showTransformationStatus('Data saved to profile successfully! It will be used for form filling.', 'success');
      
      // Also update the profile form fields to reflect the changes
      updateProfileFormFields(profile);
    });
  });
}

// Update profile form fields to reflect the changes
function updateProfileFormFields(profile) {
  // Update personal information
  if (profile.name) {
    document.getElementById('firstName').value = profile.name.first || '';
    document.getElementById('lastName').value = profile.name.last || '';
  }
  
  // Update contact information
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
  
  // Update custom fields if they exist
  if (profile.customFields) {
    document.getElementById('customFields').value = JSON.stringify(profile.customFields, null, 2);
  }
}