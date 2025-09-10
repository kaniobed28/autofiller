# API Data Transformation Feature Design

## Overview
This document outlines the design for a new feature that allows users to paste their own data (in various formats) and have AI transform it into structured data for custom form fills. This feature will eliminate the need for users to repeatedly test the API and provide a more flexible way to use custom data for form filling.

## Architecture

### Component Structure
```mermaid
graph TD
    A[User Interface] --> B[Data Parser]
    B --> C[AI Transformation Engine]
    C --> D[Structured Data Output]
    D --> E[Form Filling Engine]
    F[User Data Input] --> B
    G[Profile Data] --> C
    H[Gemini API] --> C
```

### Key Components
1. **User Interface**: Provides a text area for users to paste their data
2. **Data Parser**: Identifies the format of the input data (JSON, CSV, plain text, etc.)
3. **AI Transformation Engine**: Uses the Gemini API to transform unstructured data into structured form-fillable data
4. **Structured Data Output**: Converts AI output into a format compatible with the existing form filling system
5. **Form Filling Engine**: Existing component that fills forms with structured data

## User Interface Design

### New UI Component
A new tab or section will be added to the options page with the following elements:

1. **Data Input Area**
   - Large text area for pasting user data
   - Format detection indicator
   - Clear button

2. **Transformation Controls**
   - "Transform Data" button
   - Loading indicator
   - Error display area

3. **Output Display**
   - Preview of transformed data
   - "Use for Form Filling" button
   - "Save to Profile" option

### UI Mockup
```html
<div class="card">
  <h2>Custom Data Transformation</h2>
  <div class="section">
    <div class="form-group">
      <label for="customData">Paste your data here:</label>
      <textarea id="customData" placeholder="Paste JSON, CSV, or any structured data here..."></textarea>
    </div>
    
    <div class="form-group">
      <button id="transformData" class="btn">Transform Data with AI</button>
      <button id="clearData" class="btn btn-secondary">Clear</button>
    </div>
    
    <div id="transformationStatus" class="status hidden"></div>
    
    <div class="form-group">
      <label>Transformed Data Preview:</label>
      <div id="dataPreview" class="data-preview"></div>
    </div>
    
    <div class="form-group">
      <button id="useForFilling" class="btn">Use for Form Filling</button>
      <button id="saveToProfile" class="btn btn-secondary">Save to Profile</button>
    </div>
  </div>
</div>
```

## Data Flow

### 1. User Input Processing
```mermaid
sequenceDiagram
    participant U as User
    participant UI as UI Component
    participant DP as Data Parser
    participant AI as AI Engine
    participant FF as Form Filler

    U->>UI: Paste custom data
    UI->>DP: Send raw data
    DP->>DP: Detect format
    DP->>AI: Send parsed data + prompt
    AI->>AI: Call Gemini API
    AI->>UI: Return structured data
    UI->>U: Display preview
    U->>UI: Click "Use for Form Filling"
    UI->>FF: Send structured data
```

### 2. AI Transformation Process
1. User pastes data into the text area
2. System automatically detects data format (JSON, CSV, plain text)
3. AI transformation prompt is constructed:
   ```
   Transform the following data into structured form-fillable format.
   Input data: [USER_DATA]
   Profile context: [PROFILE_DATA]
   
   Respond ONLY with a JSON object where keys are standard field names 
   (firstName, lastName, email, phone, address, etc.) and values are 
   the corresponding values from the input data.
   ```
4. Gemini API processes the request
5. Response is parsed and validated
6. Structured data is displayed for user confirmation

## API Integration

### New Background Script Functions

#### `transformCustomData(data)`
Processes user-provided data through the AI transformation engine.

Parameters:
- `data` (string): Raw user input data

Returns:
- Promise resolving to structured data object

#### `detectDataFormat(data)`
Determines the format of the input data.

Parameters:
- `data` (string): Raw user input data

Returns:
- String indicating format ("json", "csv", "text", "unknown")

### Example Implementation
```javascript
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
```

## Data Models

### Input Data Formats
| Format | Description | Example |
|--------|-------------|---------|
| JSON | Structured data in JSON format | `{"name": "John Doe", "email": "john@example.com"}` |
| CSV | Comma-separated values | `name,email\nJohn Doe,john@example.com` |
| Text | Plain text with key-value pairs | `Name: John Doe, Email: john@example.com` |

### Output Data Structure
```javascript
{
  firstName: "John",
  lastName: "Doe",
  email: "john@example.com",
  phone: "+1234567890",
  address: "123 Main St",
  city: "New York",
  state: "NY",
  zip: "10001",
  country: "USA",
  // ... other fields as identified
}
```

## Integration with Existing Components

### Modifications to Popup UI
Add a new button in the popup to access the custom data transformation feature:
```html
<button class="btn btn-secondary" id="customData">Custom Data</button>
```

### Modifications to Content Script
No major modifications needed. The existing `fillForm` function can be reused with the transformed data.

### Modifications to Background Script
1. Add new message handlers for custom data transformation
2. Add new functions for data parsing and AI transformation
3. Maintain compatibility with existing form analysis functionality

## Error Handling

### Potential Error Scenarios
1. **Invalid API Key**: User hasn't configured their Gemini API key
2. **API Rate Limiting**: User has exceeded their API quota
3. **Data Parsing Errors**: AI fails to parse the input data correctly
4. **Network Issues**: Unable to connect to the Gemini API
5. **Invalid Input Data**: User provides completely unparseable data

### Error Responses
```javascript
// Error handling in transformation function
async function handleTransformationError(error) {
  let userMessage = "An unknown error occurred during data transformation.";
  
  if (error.message.includes("API key")) {
    userMessage = "Please configure your Gemini API key in the extension settings.";
  } else if (error.message.includes("rate limit")) {
    userMessage = "You have exceeded your API quota. Please try again later.";
  } else if (error.message.includes("network")) {
    userMessage = "Network error. Please check your internet connection.";
  } else if (error.message.includes("parse")) {
    userMessage = "Unable to parse the input data. Please check the format and try again.";
  }
  
  return { success: false, error: userMessage };
}
```

## Security Considerations

1. **Data Privacy**: User data should only be sent to the Gemini API and not stored permanently
2. **API Key Security**: Continue to follow existing security practices for API key handling
3. **Content Security**: Validate and sanitize all user input before processing
4. **Rate Limiting**: Implement client-side rate limiting to prevent abuse

## Testing Strategy

### Unit Tests
1. Test data format detection function with various input types
2. Test prompt construction with different data formats
3. Test error handling for various failure scenarios
4. Test integration with existing form filling functionality

### Integration Tests
1. End-to-end test of data transformation workflow
2. Test with various data formats (JSON, CSV, plain text)
3. Test error scenarios and user feedback

### Manual Testing
1. Test with real-world data samples
2. Verify UI behavior and user experience
3. Test integration with actual form filling on web pages