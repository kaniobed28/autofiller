# AutoFiller - AI Form Assistant

An intelligent browser extension that automatically fills web forms using AI-powered suggestions from Google Gemini.

## Features

- **AI-Powered Form Filling**: Uses Google Gemini to intelligently analyze forms and suggest appropriate values
- **Smart Field Detection**: Automatically identifies and categorizes form fields
- **Secure Profile Storage**: Safely stores your personal information using browser's secure storage
- **Customizable Settings**: Configure which sites to auto-fill and customize behavior
- **Privacy Focused**: No data leaves your browser without explicit consent
- **Custom Data Transformation**: Transform your own data (JSON, CSV, or text) into structured form-fillable data using AI

## Installation

1. Clone or download this repository
2. Open Chrome/Edge and navigate to `chrome://extensions`
3. Enable "Developer mode" in the top right
4. Click "Load unpacked" and select the extension directory

## Setup

1. Click the extension icon in your browser toolbar
2. Select "Manage Profile" to enter your personal information
3. Go to "Settings" and enter your Gemini API key
   - Get your API key from [Google AI Studio](https://aistudio.google.com/)
4. Toggle "Auto-fill enabled" to activate the extension

## Usage

- **Auto-fill a form**: Navigate to any webpage with a form and click the "AutoFill with AI" button that appears
- **Manual fill**: Click the extension icon and select "Fill Current Form" to fill the active form
- **Manage profile**: Update your personal information through the extension options
- **Custom Data Transformation**: 
  1. Click the extension icon and select "Custom Data"
  2. Paste your data (JSON, CSV, or text) into the text area
  3. Click "Transform Data with AI" to convert your data into structured form-fillable format
  4. The transformed data is automatically saved to your profile and can be used for filling forms immediately

## How It Works

1. The extension detects forms on web pages
2. When you trigger auto-fill, form fields are analyzed and sent to the Gemini API
3. Gemini processes the form context and your profile information to generate appropriate values
4. The extension fills the form with the suggested values

## Privacy & Security

- All personal data is stored locally in your browser
- No form data or personal information is sent to any server except the Google Gemini API when you explicitly trigger auto-fill
- You can review and edit all suggested values before submitting forms
- Block specific sites from auto-filling in the extension settings

## Development

### Project Structure

```
autofiller/
├── manifest.json          # Extension manifest
├── background.js          # Background service worker
├── content.js             # Content script for form detection
├── popup.html             # Popup UI
├── popup.js               # Popup functionality
├── options.html           # Options page
├── options.js             # Options page functionality
├── icons/                 # Extension icons
└── README.md              # This file
```

### Building

No build step is required. The extension uses vanilla JavaScript and can be loaded directly into the browser.

### Testing

1. Load the extension in Chrome/Edge as described in Installation
2. Navigate to any webpage with a form
3. Verify that the "AutoFill with AI" button appears
4. Click the button and verify that the form is filled

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Support

If you encounter any issues or have questions, please file an issue on the GitHub repository.# autofiller
