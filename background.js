// Background service worker for the AutoFiller extension
// Handles API communication, data storage, and event coordination

// Listen for messages from content script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log('Background received message:', request);
  
  // Handle different types of requests
  if (request.action === 'analyzeForm') {
    // Process form data and send to Gemini API
    processFormData(request.formData)
      .then(result => sendResponse({ success: true, data: result }))
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true; // Keep message channel open for async response
  } else if (request.action === 'saveProfile') {
    // Save user profile data
    saveProfileData(request.profile)
      .then(() => sendResponse({ success: true }))
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true;
  } else if (request.action === 'getProfile') {
    // Retrieve user profile data
    getProfileData()
      .then(profile => sendResponse({ success: true, profile }))
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true;
  } else if (request.action === 'transformCustomData') {
    // Transform custom data using AI
    transformCustomData(request.data)
      .then(result => sendResponse({ success: true, data: result }))
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true;
  }
});

// Process form data and get suggestions from Gemini API
async function processFormData(formData) {
  try {
    // Get user profile data
    const profile = await getProfileData();
    
    // Construct prompt for Gemini API
    const prompt = constructPrompt(formData, profile);
    
    // Call Gemini API (this would be implemented with actual API call)
    const suggestions = await callGeminiAPI(prompt);
    
    return suggestions;
  } catch (error) {
    console.error('Error processing form data:', error);
    throw error;
  }
}

// Construct prompt for Gemini API
function constructPrompt(formData, profile) {
  // Create a more detailed description of the form fields
  const fieldDescriptions = formData.fields.map(field => {
    return `${field.name || field.id} (${field.type}${field.label ? ', label: ' + field.label : ''}${field.placeholder ? ', placeholder: ' + field.placeholder : ''})`;
  }).join(', ');
  
  return `Given a ${formData.context} form with fields [${fieldDescriptions}], and user profile ${JSON.stringify(profile)}, suggest appropriate values for each field. Respond only with a JSON object where keys are field names and values are the suggested values.`;
}

// Transform custom data using AI
async function transformCustomData(data) {
  try {
    // Get user profile for context
    const profile = await getProfileData();
    
    // Detect data format
    const format = detectDataFormat(data);
    
    // Construct AI prompt
    const prompt = constructTransformationPrompt(data, format, profile);
    
    // Call Gemini API
    const result = await callGeminiAPI(prompt);
    
    return result.suggestions;
  } catch (error) {
    console.error('Error transforming custom data:', error);
    throw error;
  }
}

// Detect data format
function detectDataFormat(data) {
  // Try to parse as JSON
  try {
    JSON.parse(data);
    return 'json';
  } catch (e) {
    // Not JSON
  }
  
  // Check for CSV format (comma-separated with multiple lines)
  if (data.includes(',') && data.includes('\n')) {
    return 'csv';
  }
  
  // Default to plain text
  return 'text';
}

// Construct transformation prompt
function constructTransformationPrompt(data, format, profile) {
  return `
Transform the following ${format} data into structured form-fillable format.
Input data: ${data}
Profile context: ${JSON.stringify(profile)}

Respond ONLY with a JSON object where keys are standard field names 
(firstName, lastName, email, phone, address, city, state, zip, country, etc.) 
and values are the corresponding values from the input data.
Do not include any explanation, only the JSON object.
`;
}

// Call Gemini API
async function callGeminiAPI(prompt) {
  try {
    // Get API key and model from storage
    const [apiKey, apiModel] = await Promise.all([
      getApiKey(),
      getApiModel()
    ]);
    
    if (!apiKey) {
      throw new Error('API key not configured. Please set your Gemini API key in the extension settings by clicking the settings icon in the popup.');
    }
    
    // Validate that the selected model is supported
    const supportedModels = ['gemini-pro', 'gemini-1.5-flash', 'gemini-1.5-pro', 'gemini-pro-vision'];
    const model = apiModel || 'gemini-1.5-flash'; // Use gemini-1.5-flash as default model
    
    if (!supportedModels.includes(model)) {
      throw new Error(`Unsupported model: ${model}. Please select a supported model in the extension settings.`);
    }
    
    // Construct the API URL
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
    
    // Prepare the request body
    const requestBody = {
      contents: [{
        parts: [{
          text: prompt
        }]
      }],
      generationConfig: {
        temperature: 0.7,
        topK: 40,
        topP: 0.95,
        maxOutputTokens: 1024,
      }
    };
    
    // Make the API request
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(requestBody)
    });
    
    // Handle different HTTP status codes with specific error messages
    if (!response.ok) {
      const errorText = await response.text();
      let errorMessage = `Gemini API error: ${response.status} ${response.statusText}`;
      
      // Handle specific error cases
      switch (response.status) {
        case 400:
          errorMessage += ' - Bad Request. Please check your request format.';
          break;
        case 401:
          errorMessage += ' - Unauthorized. Please check your API key.';
          break;
        case 403:
          errorMessage += ' - Forbidden. Your API key may not have the required permissions.';
          break;
        case 404:
          errorMessage += ' - Not Found. The requested model may not exist.';
          break;
        case 429:
          errorMessage += ' - Rate Limited. You have exceeded your API quota. Please try again later or check your Google Cloud billing settings.';
          break;
        case 500:
          errorMessage += ' - Internal Server Error. This is a Google API issue. Please try again later.';
          break;
        case 503:
          errorMessage += ' - Service Unavailable. The API is temporarily unavailable. Please try again later.';
          break;
        default:
          errorMessage += ` - ${errorText || 'Unknown error occurred.'}`;
      }
      
      throw new Error(errorMessage);
    }
    
    // Parse the response
    const data = await response.json();
    
    // Check if the response contains candidates
    if (!data.candidates || data.candidates.length === 0) {
      throw new Error('Gemini API returned no candidates. The response may have been blocked due to safety settings.');
    }
    
    // Check for safety blockages
    if (data.candidates[0].finishReason === 'SAFETY') {
      throw new Error('The response was blocked due to safety concerns. Please try rephrasing your request.');
    }
    
    // Extract the generated text
    const generatedText = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    
    // Try to parse as JSON
    let suggestions = {};
    try {
      suggestions = JSON.parse(generatedText);
    } catch (parseError) {
      // If JSON parsing fails, try to extract key-value pairs
      console.warn('Failed to parse Gemini response as JSON:', generatedText);
      suggestions = extractSuggestionsFromString(generatedText);
    }
    
    return {
      suggestions: suggestions,
      confidence: {} // Confidence scores would need to be extracted separately
    };
  } catch (error) {
    console.error('Error calling Gemini API:', error);
    
    // Provide more user-friendly error messages
    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new Error('Network error. Please check your internet connection and try again.');
    }
    
    throw error;
  }
}

// Save profile data to storage
async function saveProfileData(profile) {
  return new Promise((resolve, reject) => {
    chrome.storage.local.set({ userProfile: profile }, () => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
      } else {
        resolve();
      }
    });
  });
}

// Get profile data from storage
async function getProfileData() {
  return new Promise((resolve, reject) => {
    chrome.storage.local.get(['userProfile'], (result) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
      } else {
        resolve(result.userProfile || {});
      }
    });
  });
}

// Get API key from storage
async function getApiKey() {
  return new Promise((resolve, reject) => {
    chrome.storage.local.get(['apiKey'], (result) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
      } else {
        resolve(result.apiKey || null);
      }
    });
  });
}

// Get API model from storage
async function getApiModel() {
  return new Promise((resolve, reject) => {
    chrome.storage.local.get(['apiModel'], (result) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
      } else {
        resolve(result.apiModel || null);
      }
    });
  });
}

// Extract suggestions from a string response
function extractSuggestionsFromString(text) {
  const suggestions = {};
  
  // Try to match patterns like "fieldName: value" or "fieldName: "value""
  const fieldPattern = /(["']?\w+["']?)\s*:\s*(["']?[^,"']+(?:\s+[^,"']+)*)["']?/g;
  let match;
  
  while ((match = fieldPattern.exec(text)) !== null) {
    const key = match[1].replace(/["']/g, '').trim();
    const value = match[2].replace(/["']/g, '').trim();
    suggestions[key] = value;
  }
  
  return suggestions;
}

// Initialize the extension
chrome.runtime.onInstalled.addListener(() => {
  console.log('AutoFiller extension installed');
  
  // Set default profile data if none exists
  getProfileData().then(profile => {
    if (Object.keys(profile).length === 0) {
      const defaultProfile = {
        name: {
          first: "",
          last: ""
        },
        contact: {
          email: "",
          phone: "",
          address: {
            street: "",
            city: "",
            state: "",
            zip: "",
            country: ""
          }
        }
      };
      saveProfileData(defaultProfile);
    }
  });
});