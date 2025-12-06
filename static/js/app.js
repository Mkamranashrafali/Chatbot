// Global state
let currentDocId = null;
let isProcessing = false;

// DOM Elements
const uploadArea = document.getElementById('uploadArea');
const fileInput = document.getElementById('fileInput');
const fileInfo = document.getElementById('fileInfo');
const fileName = document.getElementById('fileName');
const removeFile = document.getElementById('removeFile');
const uploadProgress = document.getElementById('uploadProgress');
const progressFill = document.getElementById('progressFill');
const progressText = document.getElementById('progressText');
const uploadStatus = document.getElementById('uploadStatus');
const chatForm = document.getElementById('chatForm');
const messageInput = document.getElementById('messageInput');
const sendButton = document.getElementById('sendButton');
const chatMessages = document.getElementById('chatMessages');
const inputHint = document.getElementById('inputHint');
const statusDot = document.getElementById('statusDot');
const statusText = document.getElementById('statusText');
const menuToggle = document.getElementById('menuToggle');
const sidebar = document.querySelector('.sidebar');
const contextModal = document.getElementById('contextModal');
const modalClose = document.getElementById('modalClose');
const modalBody = document.getElementById('modalBody');

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    checkAPIStatus();
    setupEventListeners();
    createOverlay();
});

// Create sidebar overlay for mobile
function createOverlay() {
    const overlay = document.createElement('div');
    overlay.className = 'sidebar-overlay';
    overlay.id = 'sidebarOverlay';
    document.body.appendChild(overlay);
    
    overlay.addEventListener('click', () => {
        sidebar.classList.remove('active');
        overlay.classList.remove('active');
    });
}

// Setup event listeners
function setupEventListeners() {
    // File upload
    uploadArea.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', handleFileSelect);
    uploadArea.addEventListener('dragover', handleDragOver);
    uploadArea.addEventListener('dragleave', handleDragLeave);
    uploadArea.addEventListener('drop', handleDrop);
    removeFile.addEventListener('click', resetUpload);
    
    // Chat
    chatForm.addEventListener('submit', handleSubmit);
    messageInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSubmit(e);
        }
    });
    
    // Mobile menu
    menuToggle.addEventListener('click', toggleSidebar);
    
    // Modal
    modalClose.addEventListener('click', closeModal);
    contextModal.addEventListener('click', (e) => {
        if (e.target === contextModal) closeModal();
    });
}

// Check API status
async function checkAPIStatus() {
    try {
        const response = await fetch('/api/status');
        const data = await response.json();
        
        if (data.status === 'online' && data.models_loaded) {
            statusDot.classList.add('online');
            statusDot.classList.remove('offline');
            statusText.textContent = 'Models Ready';
        } else {
            statusDot.classList.remove('online');
            statusDot.classList.add('offline');
            statusText.textContent = 'Loading Models...';
        }
    } catch (error) {
        statusDot.classList.remove('online');
        statusDot.classList.add('offline');
        statusText.textContent = 'API Offline';
    }
}

// File handling
function handleDragOver(e) {
    e.preventDefault();
    uploadArea.classList.add('drag-over');
}

function handleDragLeave(e) {
    e.preventDefault();
    uploadArea.classList.remove('drag-over');
}

function handleDrop(e) {
    e.preventDefault();
    uploadArea.classList.remove('drag-over');
    
    const files = e.dataTransfer.files;
    if (files.length > 0) {
        const file = files[0];
        if (file.type === 'application/pdf') {
            processFile(file);
        } else {
            showUploadStatus('Please upload a PDF file', 'error');
        }
    }
}

function handleFileSelect(e) {
    const file = e.target.files[0];
    if (file) {
        processFile(file);
    }
}

async function processFile(file) {
    if (isProcessing) return;
    isProcessing = true;
    
    // Show file info
    uploadArea.style.display = 'none';
    fileInfo.style.display = 'flex';
    fileName.textContent = file.name;
    
    // Show progress
    uploadProgress.style.display = 'block';
    uploadStatus.style.display = 'none';
    uploadStatus.className = 'upload-status';
    
    // Simulate progress
    let progress = 0;
    const progressInterval = setInterval(() => {
        progress += Math.random() * 15;
        if (progress > 90) progress = 90;
        progressFill.style.width = `${progress}%`;
        progressText.textContent = `Processing... ${Math.round(progress)}%`;
    }, 300);
    
    // Upload file
    const formData = new FormData();
    formData.append('file', file);
    
    try {
        const response = await fetch('/api/upload', {
            method: 'POST',
            body: formData
        });
        
        const data = await response.json();
        
        clearInterval(progressInterval);
        progressFill.style.width = '100%';
        progressText.textContent = 'Complete!';
        
        setTimeout(() => {
            uploadProgress.style.display = 'none';
            
            if (data.success) {
                currentDocId = data.doc_id;
                showUploadStatus(data.message, 'success');
                enableChat();
                clearWelcomeMessage();
                addBotMessage(`I've processed your document "${data.filename}". Created ${data.chunks_count} text chunks for analysis. Feel free to ask me any questions about the content!`);
            } else {
                showUploadStatus(data.error || 'Upload failed', 'error');
                resetUpload();
            }
        }, 500);
        
    } catch (error) {
        clearInterval(progressInterval);
        uploadProgress.style.display = 'none';
        showUploadStatus('Failed to upload file. Please try again.', 'error');
        resetUpload();
    }
    
    isProcessing = false;
}

function resetUpload() {
    currentDocId = null;
    uploadArea.style.display = 'block';
    fileInfo.style.display = 'none';
    uploadProgress.style.display = 'none';
    uploadStatus.style.display = 'none';
    uploadStatus.className = 'upload-status';
    fileInput.value = '';
    progressFill.style.width = '0%';
    disableChat();
}

function showUploadStatus(message, type) {
    uploadStatus.textContent = message;
    uploadStatus.className = `upload-status ${type}`;
    uploadStatus.style.display = 'block';
}

// Chat functions
function enableChat() {
    messageInput.disabled = false;
    sendButton.disabled = false;
    inputHint.innerHTML = '<i class="fas fa-info-circle"></i> Press Enter to send your message';
}

function disableChat() {
    messageInput.disabled = true;
    sendButton.disabled = true;
    inputHint.innerHTML = '<i class="fas fa-info-circle"></i> Upload a PDF document to start chatting';
}

function clearWelcomeMessage() {
    const welcome = chatMessages.querySelector('.welcome-message');
    if (welcome) {
        welcome.remove();
    }
}

async function handleSubmit(e) {
    e.preventDefault();
    
    const message = messageInput.value.trim();
    if (!message || !currentDocId) return;
    
    // Add user message
    addUserMessage(message);
    messageInput.value = '';
    
    // Show typing indicator
    const typingId = showTypingIndicator();
    
    try {
        const response = await fetch('/api/chat', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                message: message,
                doc_id: currentDocId
            })
        });
        
        const data = await response.json();
        
        // Remove typing indicator
        removeTypingIndicator(typingId);
        
        if (data.success) {
            addBotMessage(data.answer, data.relevant_chunks);
        } else {
            addBotMessage(`Sorry, I encountered an error: ${data.error}`);
        }
    } catch (error) {
        removeTypingIndicator(typingId);
        addBotMessage('Sorry, I encountered a network error. Please try again.');
    }
}

function addUserMessage(text) {
    const messageDiv = document.createElement('div');
    messageDiv.className = 'message user';
    messageDiv.innerHTML = `
        <div class="message-avatar">
            <i class="fas fa-user"></i>
        </div>
        <div class="message-content">
            <div class="message-bubble">${escapeHtml(text)}</div>
        </div>
    `;
    chatMessages.appendChild(messageDiv);
    scrollToBottom();
}

function addBotMessage(text, chunks = null) {
    const messageDiv = document.createElement('div');
    messageDiv.className = 'message bot';
    
    let actionsHtml = '';
    if (chunks && chunks.length > 0) {
        actionsHtml = `
            <div class="message-actions">
                <button class="context-button" onclick="showContext(${escapeHtml(JSON.stringify(chunks))})">
                    <i class="fas fa-quote-left"></i> View Context
                </button>
            </div>
        `;
    }
    
    messageDiv.innerHTML = `
        <div class="message-avatar">
            <i class="fas fa-robot"></i>
        </div>
        <div class="message-content">
            <div class="message-bubble">${escapeHtml(text)}</div>
            ${actionsHtml}
        </div>
    `;
    
    // Store chunks data on the button
    if (chunks && chunks.length > 0) {
        const contextBtn = messageDiv.querySelector('.context-button');
        contextBtn.onclick = () => showContext(chunks);
    }
    
    chatMessages.appendChild(messageDiv);
    scrollToBottom();
}

function showTypingIndicator() {
    const id = 'typing-' + Date.now();
    const typingDiv = document.createElement('div');
    typingDiv.className = 'message bot';
    typingDiv.id = id;
    typingDiv.innerHTML = `
        <div class="message-avatar">
            <i class="fas fa-robot"></i>
        </div>
        <div class="message-content">
            <div class="typing-indicator">
                <span></span>
                <span></span>
                <span></span>
            </div>
        </div>
    `;
    chatMessages.appendChild(typingDiv);
    scrollToBottom();
    return id;
}

function removeTypingIndicator(id) {
    const typing = document.getElementById(id);
    if (typing) {
        typing.remove();
    }
}

function scrollToBottom() {
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Modal functions
function showContext(chunks) {
    modalBody.innerHTML = chunks.map((chunk, index) => `
        <div class="context-chunk">
            <h4>Chunk ${index + 1}</h4>
            <p>${escapeHtml(chunk)}</p>
        </div>
    `).join('');
    contextModal.classList.add('active');
}

function closeModal() {
    contextModal.classList.remove('active');
}

// Mobile sidebar toggle
function toggleSidebar() {
    sidebar.classList.toggle('active');
    document.getElementById('sidebarOverlay').classList.toggle('active');
}

// Expose showContext to global scope for onclick handlers
window.showContext = showContext;
