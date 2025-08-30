let currentJobId = null;
let statusCheckInterval = null;

// DOM elements
const inputForm = document.getElementById('input-form');
const processingStatus = document.getElementById('processing-status');
const successState = document.getElementById('success-state');
const errorState = document.getElementById('error-state');
const tiktokUrlInput = document.getElementById('tiktok-url');
const processBtn = document.getElementById('process-btn');
const progressBar = document.getElementById('progress-bar');
const progressText = document.getElementById('progress-text');
const statusTitle = document.getElementById('status-title');
const statusMessage = document.getElementById('status-message');
const downloadBtn = document.getElementById('download-btn');
const errorMessage = document.getElementById('error-message');

// Utility functions
function showElement(element) {
    element.classList.remove('d-none');
}

function hideElement(element) {
    element.classList.add('d-none');
}

function showOnly(activeElement) {
    hideElement(inputForm);
    hideElement(processingStatus);
    hideElement(successState);
    hideElement(errorState);
    showElement(activeElement);
}

function updateProgress(progress, message) {
    progressBar.style.width = `${progress}%`;
    progressText.textContent = `${progress}%`;
    statusMessage.textContent = message;
}

function validateTikTokUrl(url) {
    const tiktokPattern = /^https?:\/\/(www\.)?(vm\.)?tiktok\.com\/.+/i;
    return tiktokPattern.test(url);
}

function showError(message) {
    errorMessage.textContent = message;
    showOnly(errorState);
}

function showSuccess(downloadUrl) {
    downloadBtn.href = downloadUrl;
    showOnly(successState);
}

function resetForm() {
    // Clear current job
    currentJobId = null;
    
    // Stop status checking
    if (statusCheckInterval) {
        clearInterval(statusCheckInterval);
        statusCheckInterval = null;
    }
    
    // Reset form
    tiktokUrlInput.value = '';
    processBtn.disabled = false;
    
    // Reset progress
    updateProgress(0, 'Ready to process...');
    
    // Show input form
    showOnly(inputForm);
}

async function startProcessing() {
    const url = tiktokUrlInput.value.trim();
    
    // Validate URL
    if (!url) {
        alert('Please enter a TikTok URL');
        return;
    }
    
    if (!validateTikTokUrl(url)) {
        alert('Please enter a valid TikTok URL');
        return;
    }
    
    try {
        // Disable button
        processBtn.disabled = true;
        processBtn.innerHTML = '<i class="fas fa-spinner fa-spin me-2"></i>Starting...';
        
        // Start processing
        const response = await fetch('/process', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ url: url })
        });
        
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.detail || 'Failed to start processing');
        }
        
        const data = await response.json();
        currentJobId = data.job_id;
        
        // Show processing status
        showOnly(processingStatus);
        updateProgress(0, 'Processing started...');
        
        // Start status checking
        checkStatus();
        statusCheckInterval = setInterval(checkStatus, 2000);
        
    } catch (error) {
        console.error('Error starting processing:', error);
        processBtn.disabled = false;
        processBtn.innerHTML = '<i class="fas fa-magic me-2"></i>Process Video';
        showError(`Failed to start processing: ${error.message}`);
    }
}

async function checkStatus() {
    if (!currentJobId) return;
    
    try {
        const response = await fetch(`/status/${currentJobId}`);
        
        if (!response.ok) {
            throw new Error('Failed to check status');
        }
        
        const status = await response.json();
        
        // Update progress
        updateProgress(status.progress, status.message);
        
        // Handle different statuses
        switch (status.status) {
            case 'completed':
                clearInterval(statusCheckInterval);
                statusCheckInterval = null;
                showSuccess(status.download_url);
                break;
                
            case 'error':
                clearInterval(statusCheckInterval);
                statusCheckInterval = null;
                showError(status.error || 'Processing failed');
                break;
                
            case 'downloading':
                statusTitle.textContent = 'Downloading Video';
                break;
                
            case 'processing':
                statusTitle.textContent = 'Processing Video';
                break;
                
            default:
                statusTitle.textContent = 'Processing Your Video';
        }
        
    } catch (error) {
        console.error('Error checking status:', error);
        clearInterval(statusCheckInterval);
        statusCheckInterval = null;
        showError('Failed to check processing status');
    }
}

// Event listeners
document.addEventListener('DOMContentLoaded', function() {
    // Enter key support for URL input
    tiktokUrlInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            startProcessing();
        }
    });
    
    // Real-time URL validation
    tiktokUrlInput.addEventListener('input', function() {
        const url = this.value.trim();
        const isValid = url === '' || validateTikTokUrl(url);
        
        if (isValid) {
            this.classList.remove('is-invalid');
            this.classList.add('is-valid');
            processBtn.disabled = false;
        } else {
            this.classList.remove('is-valid');
            this.classList.add('is-invalid');
            processBtn.disabled = true;
        }
    });
    
    // Clean up on page unload
    window.addEventListener('beforeunload', function() {
        if (statusCheckInterval) {
            clearInterval(statusCheckInterval);
        }
    });
});

// Global functions
window.startProcessing = startProcessing;
window.resetForm = resetForm;

// Handle download button clicks
document.addEventListener('click', function(e) {
    if (e.target.id === 'download-btn' || e.target.closest('#download-btn')) {
        // Add some visual feedback
        const btn = document.getElementById('download-btn');
        const originalText = btn.innerHTML;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin me-2"></i>Downloading...';
        
        setTimeout(() => {
            btn.innerHTML = originalText;
        }, 2000);
    }
});

// Show toast notifications
function showToast(message, type = 'info') {
    // Create toast element
    const toast = document.createElement('div');
    toast.className = `toast align-items-center text-white bg-${type} border-0`;
    toast.setAttribute('role', 'alert');
    toast.setAttribute('aria-live', 'assertive');
    toast.setAttribute('aria-atomic', 'true');
    
    toast.innerHTML = `
        <div class="d-flex">
            <div class="toast-body">
                ${message}
            </div>
            <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button>
        </div>
    `;
    
    // Add to page
    let toastContainer = document.querySelector('.toast-container');
    if (!toastContainer) {
        toastContainer = document.createElement('div');
        toastContainer.className = 'toast-container position-fixed bottom-0 end-0 p-3';
        document.body.appendChild(toastContainer);
    }
    
    toastContainer.appendChild(toast);
    
    // Show toast
    const bsToast = new bootstrap.Toast(toast);
    bsToast.show();
    
    // Remove from DOM after hiding
    toast.addEventListener('hidden.bs.toast', () => {
        toast.remove();
    });
}
