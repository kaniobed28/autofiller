// Content script for AutoFiller extension
// Detects forms, analyzes fields, and handles auto-filling

// Run when the page loads
window.addEventListener('load', () => {
  initializeFormDetection();
});

// Also run when the DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeFormDetection);
} else {
  initializeFormDetection();
}

// Initialize form detection
function initializeFormDetection() {
  // Find all forms on the page
  const forms = document.querySelectorAll('form');
  
  // Add auto-fill buttons to each form
  forms.forEach(form => {
    addAutoFillButton(form);
  });
  
  // Set up mutation observer to detect dynamically added forms
  const observer = new MutationObserver(mutations => {
    mutations.forEach(mutation => {
      mutation.addedNodes.forEach(node => {
        if (node.nodeType === Node.ELEMENT_NODE) {
          if (node.tagName === 'FORM') {
            addAutoFillButton(node);
          } else {
            const forms = node.querySelectorAll('form');
            forms.forEach(form => addAutoFillButton(form));
          }
        }
      });
    });
  });
  
  observer.observe(document.body, {
    childList: true,
    subtree: true
  });
}

// Add auto-fill button to a form
function addAutoFillButton(form) {
  // Check if button already exists
  if (form.querySelector('.autofiller-btn')) return;
  
  // Create auto-fill button
  const button = document.createElement('button');
  button.className = 'autofiller-btn';
  button.textContent = 'AutoFill with AI';
  button.type = 'button';
  button.style.cssText = `
    margin: 10px 0;
    padding: 8px 16px;
    background-color: #4285f4;
    color: white;
    border: none;
    border-radius: 4px;
    cursor: pointer;
    font-size: 14px;
  `;
  
  // Add click event
  button.addEventListener('click', () => {
    analyzeAndFillForm(form);
  });
  
  // Add button to form
  form.appendChild(button);
}

// Analyze form and send to background script for processing
async function analyzeAndFillForm(form) {
  try {
    // Collect form data
    const formData = collectFormData(form);
    
    // Send to background script for processing
    const response = await chrome.runtime.sendMessage({
      action: 'analyzeForm',
      formData: formData
    });
    
    if (response.success) {
      // Fill form with suggestions
      fillForm(form, response.data.suggestions);
    } else {
      console.error('Error analyzing form:', response.error);
      alert('Error analyzing form: ' + response.error);
    }
  } catch (error) {
    console.error('Error sending message to background script:', error);
    alert('Error communicating with extension backend');
  }
}

// Collect form data for analysis
function collectFormData(form) {
  const fields = [];
  const elements = form.querySelectorAll('input, select, textarea');
  
  elements.forEach(element => {
    // Skip buttons and hidden fields
    if (element.type === 'submit' || element.type === 'button' || 
        element.type === 'hidden' || element.type === 'reset') {
      return;
    }
    
    // Enhanced field analysis
    const field = analyzeFormField(element);
    fields.push(field);
  });
  
  // Determine form context based on fields and page content
  const context = determineFormContext(form, fields);
  
  return {
    url: window.location.href,
    fields: fields,
    context: context
  };
}

// Get label for a form field
function getFieldLabel(element) {
  // Check if there's an associated label element
  if (element.id) {
    const label = document.querySelector(`label[for="${element.id}"]`);
    if (label) return label.textContent.trim();
  }
  
  // Check for aria-label
  if (element.getAttribute('aria-label')) {
    return element.getAttribute('aria-label');
  }
  
  // Check for aria-labelledby
  if (element.getAttribute('aria-labelledby')) {
    const label = document.getElementById(element.getAttribute('aria-labelledby'));
    if (label) return label.textContent.trim();
  }
  
  // Check for adjacent label
  const parent = element.parentElement;
  if (parent && parent.tagName === 'LABEL') {
    return parent.textContent.trim();
  }
  
  // Check for text content in parent elements
  const labels = parent ? parent.querySelectorAll('label') : [];
  if (labels.length > 0) {
    return labels[0].textContent.trim();
  }
  
  return '';
}

// Determine form context based on fields and page content
function determineFormContext(form, fields) {
  // Check for keywords in form attributes
  const formHtml = form.innerHTML.toLowerCase();
  
  if (formHtml.includes('register') || formHtml.includes('signup')) {
    return 'registration';
  }
  
  if (formHtml.includes('login') || formHtml.includes('signin')) {
    return 'login';
  }
  
  if (formHtml.includes('checkout') || formHtml.includes('payment')) {
    return 'checkout';
  }
  
  if (formHtml.includes('contact')) {
    return 'contact';
  }
  
  // Check field types to determine context
  const fieldTypes = fields.map(f => f.type);
  const fieldNames = fields.map(f => f.name.toLowerCase());
  
  if (fieldNames.includes('creditcard') || fieldNames.includes('cardnumber') ||
      fieldNames.includes('expiry') || fieldNames.includes('cvv')) {
    return 'payment';
  }
  
  if (fieldNames.includes('firstname') && fieldNames.includes('lastname') &&
      fieldNames.includes('email')) {
    return 'registration';
  }
  
  // Default context
  return 'general';
}

// Fill form with suggestions
function fillForm(form, suggestions) {
  const elements = form.querySelectorAll('input, select, textarea');
  
  elements.forEach(element => {
    // Get field identifier
    const fieldName = (element.name || element.id || '').toLowerCase();
    
    // Find matching suggestion
    let value = null;
    
    // Try to match by field name
    if (suggestions[fieldName]) {
      value = suggestions[fieldName];
    }
    
    // Try to match by semantic type
    if (!value && element.semanticType && suggestions[element.semanticType]) {
      value = suggestions[element.semanticType];
    }
    
    // Try to match by common field names
    if (!value) {
      for (const [key, val] of Object.entries(suggestions)) {
        if (fieldName.includes(key) || key.includes(fieldName)) {
          value = val;
          break;
        }
      }
    }
    
    // Fill the field if we found a match
    if (value !== null && element.type !== 'submit' && element.type !== 'button' &&
        element.type !== 'hidden' && element.type !== 'reset') {
      element.value = value;
      
      // Trigger events to ensure the change is recognized
      element.dispatchEvent(new Event('input', { bubbles: true }));
      element.dispatchEvent(new Event('change', { bubbles: true }));
    }
  });
}

// Enhanced form field analysis
function analyzeFormField(element) {
  const fieldData = {
    id: element.id || '',
    name: element.name || '',
    type: element.type,
    label: getFieldLabel(element),
    placeholder: element.placeholder || '',
    value: element.value || '',
    className: element.className || '',
    tagName: element.tagName || '',
    required: element.hasAttribute('required'),
    disabled: element.hasAttribute('disabled')
  };
  
  // Determine semantic type based on attributes and naming
  fieldData.semanticType = determineSemanticType(fieldData);
  
  return fieldData;
}

// Determine semantic type of a field
function determineSemanticType(fieldData) {
  const name = (fieldData.name || '').toLowerCase();
  const id = (fieldData.id || '').toLowerCase();
  const label = (fieldData.label || '').toLowerCase();
  const placeholder = (fieldData.placeholder || '').toLowerCase();
  const className = (fieldData.className || '').toLowerCase();
  
  // Combine all text for matching
  const combinedText = [name, id, label, placeholder, className].join(' ');
  
  // Check for common field types
  if (combinedText.includes('first') && combinedText.includes('name') ||
      combinedText.includes('firstname')) {
    return 'firstName';
  }
  
  if (combinedText.includes('last') && combinedText.includes('name') ||
      combinedText.includes('lastname') || combinedText.includes('surname')) {
    return 'lastName';
  }
  
  if (combinedText.includes('email') || combinedText.includes('e-mail')) {
    return 'email';
  }
  
  if (combinedText.includes('phone') || combinedText.includes('tel') ||
      combinedText.includes('mobile') || combinedText.includes('cell')) {
    return 'phone';
  }
  
  if (combinedText.includes('address') && !combinedText.includes('email')) {
    return 'address';
  }
  
  if (combinedText.includes('city') || combinedText.includes('town')) {
    return 'city';
  }
  
  if (combinedText.includes('state') || combinedText.includes('province') ||
      combinedText.includes('region')) {
    return 'state';
  }
  
  if (combinedText.includes('zip') || combinedText.includes('postal') ||
      combinedText.includes('code') && (combinedText.includes('zip') || combinedText.includes('post'))) {
    return 'zip';
  }
  
  if (combinedText.includes('country')) {
    return 'country';
  }
  
  if (combinedText.includes('company') || combinedText.includes('organization') ||
      combinedText.includes('organisation')) {
    return 'company';
  }
  
  if (combinedText.includes('job') && combinedText.includes('title') ||
      combinedText.includes('position')) {
    return 'jobTitle';
  }
  
  // Return the original type if no semantic type is determined
  return fieldData.type;
}