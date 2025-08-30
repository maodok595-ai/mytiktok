let currentJobId = null;
let statusCheckInterval = null;

// DOM elements
const inputForm = document.getElementById('input-form');
const processingStatus = document.getElementById('processing-status');
const successState = document.getElementById('success-state');
const errorState = document.getElementById('error-state');
const videoFileInput = document.getElementById('video-file');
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

function validateVideoFile(file) {
    if (!file) return false;
    return file.type.startsWith('video/');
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
    videoFileInput.value = '';
    processBtn.disabled = false;
    
    // Reset progress
    updateProgress(0, 'Prêt pour le traitement...');
    
    // Show input form
    showOnly(inputForm);
}

async function startProcessing() {
    const file = videoFileInput.files[0];
    
    // Validate file
    if (!file) {
        alert('Veuillez sélectionner un fichier vidéo');
        return;
    }
    
    if (!validateVideoFile(file)) {
        alert('Veuillez sélectionner un fichier vidéo valide');
        return;
    }
    
    try {
        // Disable button
        processBtn.disabled = true;
        processBtn.innerHTML = '<i class="fas fa-spinner fa-spin me-2"></i>Téléchargement...';
        
        // Create FormData for file upload
        const formData = new FormData();
        formData.append('file', file);
        
        // Start processing
        const response = await fetch('/upload', {
            method: 'POST',
            body: formData
        });
        
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.detail || 'Erreur lors du téléchargement');
        }
        
        const data = await response.json();
        currentJobId = data.job_id;
        
        // Show processing status
        showOnly(processingStatus);
        updateProgress(0, 'Traitement démarré...');
        
        // Start status checking
        checkStatus();
        statusCheckInterval = setInterval(checkStatus, 2000);
        
    } catch (error) {
        console.error('Error starting processing:', error);
        processBtn.disabled = false;
        processBtn.innerHTML = '<i class="fas fa-magic me-2"></i>Traiter la vidéo';
        showError(`Erreur lors du traitement: ${error.message}`);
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
                statusTitle.textContent = 'Téléchargement vidéo';
                break;
                
            case 'processing':
                statusTitle.textContent = 'Traitement vidéo';
                break;
                
            default:
                statusTitle.textContent = 'Traitement de votre vidéo';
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
    // File input validation
    videoFileInput.addEventListener('change', function() {
        const file = this.files[0];
        const isValid = validateVideoFile(file);
        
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
