/* ==========================================================================
   BigQuery Release Insights - JavaScript Logic (Vanilla JS)
   ========================================================================== */

// Application State
let appState = {
    notes: [],          // Raw release notes fetched from API
    filteredNotes: [],  // Notes after applying search, category filters, and sorting
    selectedNoteId: null,// Currently selected note ID for tweeting
    lastFetched: null,  // Timestamp of the last successful fetch
    currentCategory: 'all',
    searchQuery: '',
    sortBy: 'newest',
    theme: 'dark'
};

// DOM Elements
const elements = {
    refreshBtn: document.getElementById('refresh-btn'),
    refreshSpinner: document.getElementById('refresh-spinner'),
    exportCsvBtn: document.getElementById('export-csv-btn'),
    notesContainer: document.getElementById('notes-container'),
    searchInput: document.getElementById('search-input'),
    clearSearchBtn: document.getElementById('clear-search'),
    sortSelect: document.getElementById('sort-select'),
    categoryPills: document.getElementById('category-pills'),
    errorBanner: document.getElementById('error-banner'),
    errorMessage: document.getElementById('error-message'),
    errorRetryBtn: document.getElementById('error-retry-btn'),
    emptyState: document.getElementById('empty-state'),
    resetFiltersBtn: document.getElementById('reset-filters-btn'),
    
    // Stats elements
    statTotal: document.getElementById('stat-total'),
    statFeatures: document.getElementById('stat-features'),
    statChanges: document.getElementById('stat-changes'),
    statLastSync: document.getElementById('stat-last-sync'),
    
    // Selection Bar elements
    selectionBar: document.getElementById('selection-bar'),
    selectedCountText: document.getElementById('selected-count'),
    deselectAllBtn: document.getElementById('deselect-all-btn'),
    tweetSelectionBtn: document.getElementById('tweet-selection-btn'),
    
    // Modal elements
    tweetModal: document.getElementById('tweet-modal'),
    closeModalBtn: document.getElementById('close-modal'),
    cancelTweetBtn: document.getElementById('cancel-tweet-btn'),
    submitTweetBtn: document.getElementById('submit-tweet-btn'),
    modalRefCategory: document.getElementById('modal-ref-category'),
    modalRefTitle: document.getElementById('modal-ref-title'),
    modalRefDate: document.getElementById('modal-ref-date'),
    tweetTextarea: document.getElementById('tweet-textarea'),
    charCounter: document.getElementById('char-counter'),
    
    // X Preview elements
    xPreviewText: document.getElementById('x-preview-text'),
    xPreviewCardTitle: document.getElementById('x-preview-card-title'),
    themeToggleBtn: document.getElementById('theme-toggle')
};

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
    // Load theme setting
    const savedTheme = localStorage.getItem('theme') || 'dark';
    document.documentElement.setAttribute('data-theme', savedTheme);
    appState.theme = savedTheme;
    updateThemeIcon(savedTheme);

    setupEventListeners();
    fetchReleaseNotes();
});

// Setup Event Listeners
function setupEventListeners() {
    // Theme toggle and Refresh handlers
    elements.themeToggleBtn.addEventListener('click', toggleTheme);
    elements.refreshBtn.addEventListener('click', fetchReleaseNotes);
    elements.errorRetryBtn.addEventListener('click', fetchReleaseNotes);
    elements.exportCsvBtn.addEventListener('click', exportToCSV);
    
    // Search handlers
    elements.searchInput.addEventListener('input', handleSearchInput);
    elements.clearSearchBtn.addEventListener('click', () => {
        elements.searchInput.value = '';
        appState.searchQuery = '';
        elements.clearSearchBtn.classList.add('hidden');
        applyFiltersAndRender();
    });
    
    // Sort handler
    elements.sortSelect.addEventListener('change', (e) => {
        appState.sortBy = e.target.value;
        applyFiltersAndRender();
    });
    
    // Reset filters
    elements.resetFiltersBtn.addEventListener('click', resetFilters);
    
    // Category pill filters
    elements.categoryPills.addEventListener('click', (e) => {
        const pill = e.target.closest('.pill');
        if (!pill) return;
        
        // Remove active class from all pills
        elements.categoryPills.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        
        appState.currentCategory = pill.dataset.category;
        applyFiltersAndRender();
    });
    
    // Selection Bar handlers
    elements.deselectAllBtn.addEventListener('click', clearSelection);
    elements.tweetSelectionBtn.addEventListener('click', () => {
        if (appState.selectedNoteId) {
            openTweetModal(appState.selectedNoteId);
        }
    });
    
    // Modal handlers
    elements.closeModalBtn.addEventListener('click', closeTweetModal);
    elements.cancelTweetBtn.addEventListener('click', closeTweetModal);
    elements.tweetTextarea.addEventListener('input', handleTweetTextareaInput);
    elements.submitTweetBtn.addEventListener('click', handleTweetSubmit);
    
    // Close modal on click outside modal-card
    elements.tweetModal.addEventListener('click', (e) => {
        if (e.target === elements.tweetModal) {
            closeTweetModal();
        }
    });
}

// Fetch Release Notes from API
async function fetchReleaseNotes() {
    showLoading(true);
    elements.errorBanner.classList.add('hidden');
    
    try {
        const response = await fetch('/api/release-notes');
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const result = await response.json();
        
        if (result.status === 'success') {
            appState.notes = result.data;
            appState.lastFetched = new Date();
            
            updateStats();
            applyFiltersAndRender();
        } else {
            throw new Error(result.message || 'Unknown backend error');
        }
    } catch (error) {
        console.error("Error fetching release notes:", error);
        elements.errorMessage.textContent = error.message || 'Connection timed out or failed to parse feed.';
        elements.errorBanner.classList.remove('hidden');
        elements.notesContainer.innerHTML = '';
        elements.exportCsvBtn.disabled = true;
    } finally {
        showLoading(false);
    }
}

// Control UI Loading State
function showLoading(isLoading) {
    if (isLoading) {
        elements.refreshSpinner.classList.remove('hidden');
        elements.refreshBtn.disabled = true;
        elements.exportCsvBtn.disabled = true;
        
        // Render skeletons if there's no data yet
        if (appState.notes.length === 0) {
            elements.notesContainer.innerHTML = `
                <div class="skeleton-wrapper">
                    <div class="skeleton-card"></div>
                    <div class="skeleton-card"></div>
                    <div class="skeleton-card"></div>
                </div>
            `;
        }
    } else {
        elements.refreshSpinner.classList.add('hidden');
        elements.refreshBtn.disabled = false;
    }
}

// Update Stats Dashboard
function updateStats() {
    elements.statTotal.textContent = appState.notes.length;
    
    // Count features
    const featuresCount = appState.notes.filter(note => 
        note.category.toLowerCase().includes('feature')
    ).length;
    elements.statFeatures.textContent = featuresCount;
    
    // Count changes & fixes
    const changesCount = appState.notes.filter(note => 
        note.category.toLowerCase().includes('change') || 
        note.category.toLowerCase().includes('fix') ||
        note.category.toLowerCase().includes('deprecation')
    ).length;
    elements.statChanges.textContent = changesCount;
    
    // Set last fetched time
    if (appState.lastFetched) {
        const timeStr = appState.lastFetched.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        elements.statLastSync.textContent = timeStr;
        elements.statLastSync.classList.remove('stat-small-text');
    }
}

// Handle Search Field Input
function handleSearchInput(e) {
    appState.searchQuery = e.target.value.trim().toLowerCase();
    
    if (appState.searchQuery.length > 0) {
        elements.clearSearchBtn.classList.remove('hidden');
    } else {
        elements.clearSearchBtn.classList.add('hidden');
    }
    
    // Filter on input (de-bouncing is not strictly needed for local array, it is extremely fast)
    applyFiltersAndRender();
}

// Reset Search and Pill Filters
function resetFilters() {
    elements.searchInput.value = '';
    appState.searchQuery = '';
    elements.clearSearchBtn.classList.add('hidden');
    
    appState.currentCategory = 'all';
    elements.categoryPills.querySelectorAll('.pill').forEach(p => {
        if (p.dataset.category === 'all') {
            p.classList.add('active');
        } else {
            p.classList.remove('active');
        }
    });
    
    applyFiltersAndRender();
}

// Core Filter and Sort Logic
function applyFiltersAndRender() {
    let result = [...appState.notes];
    
    // 1. Apply category filter
    if (appState.currentCategory !== 'all') {
        result = result.filter(note => {
            const cat = note.category.toLowerCase();
            const filterCat = appState.currentCategory.toLowerCase();
            
            if (filterCat === 'change') {
                // Combine changes, fixes
                return cat.includes('change') || cat.includes('fix');
            }
            return cat.includes(filterCat);
        });
    }
    
    // 2. Apply search query
    if (appState.searchQuery) {
        result = result.filter(note => 
            note.title.toLowerCase().includes(appState.searchQuery) ||
            note.content.toLowerCase().includes(appState.searchQuery)
        );
    }
    
    // 3. Apply sorting (by publication date 'updated')
    result.sort((a, b) => {
        const dateA = new Date(a.updated || 0);
        const dateB = new Date(b.updated || 0);
        return appState.sortBy === 'newest' ? dateB - dateA : dateA - dateB;
    });
    
    appState.filteredNotes = result;
    elements.exportCsvBtn.disabled = result.length === 0;
    renderNotes();
}

// Render filtered release notes as cards
function renderNotes() {
    const container = elements.notesContainer;
    container.innerHTML = '';
    
    if (appState.filteredNotes.length === 0) {
        elements.emptyState.classList.remove('hidden');
        return;
    }
    
    elements.emptyState.classList.add('hidden');
    
    appState.filteredNotes.forEach(note => {
        const card = document.createElement('article');
        card.className = `release-card animate-fade-in ${appState.selectedNoteId === note.id ? 'selected' : ''}`;
        card.dataset.id = note.id;
        
        // Define category style for class selection
        let categoryClass = 'general';
        const cat = note.category.toLowerCase();
        if (cat.includes('feature')) categoryClass = 'feature';
        else if (cat.includes('change') || cat.includes('fix')) categoryClass = 'change';
        else if (cat.includes('deprecation')) categoryClass = 'deprecation';
        
        card.innerHTML = `
            <div class="card-selection-area">
                <div class="card-checkbox" title="Select this update to tweet">
                    ${appState.selectedNoteId === note.id ? '<i class="fa-solid fa-check"></i>' : ''}
                </div>
            </div>
            
            <div class="card-main-content">
                <div class="card-header-meta">
                    <div class="meta-left">
                        <span class="category-badge ${categoryClass}">${note.category}</span>
                        <span class="card-date"><i class="fa-regular fa-calendar"></i> ${note.formatted_date || note.updated}</span>
                    </div>
                    
                    <div class="card-actions">
                        <button class="copy-action-link" title="Copy update to clipboard" data-copy-id="${note.id}">
                            <i class="fa-regular fa-copy"></i>
                        </button>
                        <button class="share-action-link" title="Customize and tweet about this update" data-tweet-id="${note.id}">
                            <i class="fa-brands fa-x-twitter"></i>
                        </button>
                    </div>
                </div>
                
                <h2 class="card-title">${note.title}</h2>
                <div class="card-body-content">${note.content}</div>
            </div>
        `;
        
        // Event listener for selecting cards (except if clicking links or any card buttons)
        card.addEventListener('click', (e) => {
            const isClickableElement = e.target.closest('a') || e.target.closest('button') || e.target.closest('.share-action-link') || e.target.closest('.copy-action-link');
            if (!isClickableElement) {
                toggleNoteSelection(note.id);
            }
        });
        
        // Copy Button Handler
        const copyBtn = card.querySelector('.copy-action-link');
        copyBtn.addEventListener('click', (e) => {
            e.stopPropagation(); // Avoid triggering card selection
            
            const div = document.createElement("div");
            div.innerHTML = note.content;
            const plainContent = div.textContent || div.innerText || "";
            
            const copyText = `Google BigQuery Release - ${note.category}\nDate: ${note.formatted_date || note.updated}\nTitle: ${note.title}\n\n${plainContent}\n\nLink: ${note.link}`;
            
            copyToClipboard(copyText, copyBtn);
        });
        
        // Direct Share Button on the card header
        const shareBtn = card.querySelector('.share-action-link');
        shareBtn.addEventListener('click', (e) => {
            e.stopPropagation(); // Avoid triggering card selection
            openTweetModal(note.id);
        });
        
        container.appendChild(card);
    });
}

// Toggle release note selection
function toggleNoteSelection(noteId) {
    if (appState.selectedNoteId === noteId) {
        // Deselect
        appState.selectedNoteId = null;
    } else {
        // Select this note (single selection mode)
        appState.selectedNoteId = noteId;
    }
    
    // Update Selection Bar
    updateSelectionBar();
    
    // Rerender notes to display border highlights and checkboxes without refetching
    // We can do this efficiently by editing classes instead of full re-renders, but
    // since the DOM is small, running renderNotes updates classes quickly.
    const cards = elements.notesContainer.querySelectorAll('.release-card');
    cards.forEach(card => {
        const id = card.dataset.id;
        const checkbox = card.querySelector('.card-checkbox');
        if (id === appState.selectedNoteId) {
            card.classList.add('selected');
            checkbox.innerHTML = '<i class="fa-solid fa-check"></i>';
        } else {
            card.classList.remove('selected');
            checkbox.innerHTML = '';
        }
    });
}

// Clear Selection state
function clearSelection() {
    appState.selectedNoteId = null;
    updateSelectionBar();
    
    const cards = elements.notesContainer.querySelectorAll('.release-card');
    cards.forEach(card => {
        card.classList.remove('selected');
        card.querySelector('.card-checkbox').innerHTML = '';
    });
}

// Manage Selection Floating Bar view
function updateSelectionBar() {
    const isSelected = appState.selectedNoteId !== null;
    
    if (isSelected) {
        elements.selectedCountText.textContent = "1";
        elements.selectionBar.classList.add('active');
        elements.selectionBar.classList.remove('hidden');
    } else {
        elements.selectionBar.classList.remove('active');
        setTimeout(() => {
            // Keep hidden in sync with transition
            if (appState.selectedNoteId === null) {
                elements.selectionBar.classList.add('hidden');
            }
        }, 300);
    }
}

// Open Tweet Modal & compose prefilled template text
function openTweetModal(noteId) {
    const note = appState.notes.find(n => n.id === noteId);
    if (!note) return;
    
    // Update Modal References
    elements.modalRefCategory.textContent = note.category;
    
    // Add correct class styling for category
    elements.modalRefCategory.className = 'ref-badge';
    const cat = note.category.toLowerCase();
    if (cat.includes('feature')) elements.modalRefCategory.classList.add('feature');
    else if (cat.includes('change') || cat.includes('fix')) elements.modalRefCategory.classList.add('change');
    else if (cat.includes('deprecation')) elements.modalRefCategory.classList.add('deprecation');
    else elements.modalRefCategory.classList.add('general');

    elements.modalRefTitle.textContent = note.title;
    elements.modalRefDate.textContent = note.formatted_date || note.updated;
    
    // Strip HTML Tags for clean text in pre-composed tweet
    const div = document.createElement("div");
    div.innerHTML = note.content;
    let plainContent = div.textContent || div.innerText || "";
    
    // Truncate clean content if it's too long
    plainContent = plainContent.trim().replace(/\s+/g, ' ');
    if (plainContent.length > 120) {
        plainContent = plainContent.substring(0, 117) + "...";
    }
    
    // Shorten title if needed
    let cleanTitle = note.title;
    // Strip "BigQuery - " prefix since it's already redundant with hashtags
    cleanTitle = cleanTitle.replace(/^BigQuery\s*-\s*/gi, '');

    // Setup template: 🚀 [Category]: [Title] \n [Truncated Body] \n Link: [link] \n #BigQuery #GoogleCloud
    let template = `🚀 BigQuery Release - ${note.category}\n\n"${cleanTitle}"\n\n${plainContent}\n\nFeed Link: ${note.link || 'https://cloud.google.com/bigquery/docs/release-notes'}\n#BigQuery #GCP`;
    
    // Ensure we don't start beyond 280 characters limit out of the box
    if (template.length > 280) {
        // More aggressive truncation of description
        const overLimit = template.length - 280;
        const availableDescLen = Math.max(50, plainContent.length - overLimit - 10);
        plainContent = plainContent.substring(0, availableDescLen) + "...";
        template = `🚀 BigQuery Release - ${note.category}\n\n"${cleanTitle}"\n\n${plainContent}\n\nFeed: ${note.link || 'https://cloud.google.com/bigquery/docs/release-notes'}\n#BigQuery #GCP`;
    }
    
    // Set modal text area
    elements.tweetTextarea.value = template;
    
    // Update live previews & character counters
    updateTweetCounterAndPreview();
    
    // Display Modal
    elements.tweetModal.classList.add('active');
    elements.tweetModal.classList.remove('hidden');
    
    // Auto-focus textarea
    setTimeout(() => {
        elements.tweetTextarea.focus();
    }, 100);
}

// Close Tweet Modal
function closeTweetModal() {
    elements.tweetModal.classList.remove('active');
    setTimeout(() => {
        if (!elements.tweetModal.classList.contains('active')) {
            elements.tweetModal.classList.add('hidden');
        }
    }, 300);
}

// Live character counter & X preview card updating
function handleTweetTextareaInput() {
    updateTweetCounterAndPreview();
}

function updateTweetCounterAndPreview() {
    const text = elements.tweetTextarea.value;
    const len = text.length;
    
    elements.charCounter.textContent = `${len} / 280`;
    
    // Add visual warning flags depending on character limits
    const counterSpan = elements.charCounter;
    counterSpan.className = ''; // Reset
    
    if (len >= 280) {
        counterSpan.classList.add('danger');
        elements.submitTweetBtn.disabled = true;
    } else if (len >= 250) {
        counterSpan.classList.add('warning');
        elements.submitTweetBtn.disabled = false;
    } else {
        elements.submitTweetBtn.disabled = false;
    }
    
    // Update live text preview
    // Replace newlines with break tags for visual preview accuracy
    elements.xPreviewText.innerHTML = text.replace(/\n/g, '<br>');
    
    // Update preview link details
    if (appState.selectedNoteId) {
        const note = appState.notes.find(n => n.id === appState.selectedNoteId);
        if (note) {
            elements.xPreviewCardTitle.textContent = note.title;
        }
    } else {
        elements.xPreviewCardTitle.textContent = "BigQuery Release Notes | Google Cloud";
    }
}

// Tweet submission (Opens Web Intent link)
function handleTweetSubmit() {
    const text = elements.tweetTextarea.value;
    if (text.length > 280) return;
    
    const tweetUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(tweetUrl, '_blank', 'width=550,height=420,toolbar=0,menubar=0,location=0,status=0,scrollbars=yes');
    
    closeTweetModal();
    clearSelection();
}

// Copy to Clipboard Utility
function copyToClipboard(text, buttonElement) {
    navigator.clipboard.writeText(text).then(() => {
        const icon = buttonElement.querySelector('i');
        const originalClass = icon.className;
        
        icon.className = 'fa-solid fa-check';
        buttonElement.classList.add('copied');
        
        setTimeout(() => {
            icon.className = originalClass;
            buttonElement.classList.remove('copied');
        }, 1500);
    }).catch(err => {
        console.error('Failed to copy text: ', err);
    });
}

// Export Filtered Release Notes to CSV File
function exportToCSV() {
    if (appState.filteredNotes.length === 0) {
        alert("No release notes available to export.");
        return;
    }
    
    const headers = ["ID", "Category", "Date", "Title", "Content", "Link"];
    const rows = appState.filteredNotes.map(note => {
        const div = document.createElement("div");
        div.innerHTML = note.content;
        const plainContent = div.textContent || div.innerText || "";
        
        return [
            note.id,
            note.category,
            note.formatted_date || note.updated,
            note.title,
            plainContent,
            note.link
        ];
    });
    
    const csvContent = [
        headers.map(h => escapeCSVField(h)).join(","),
        ...rows.map(row => row.map(cell => escapeCSVField(cell)).join(","))
    ].join("\n");
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    
    const dateStr = new Date().toISOString().slice(0, 10);
    link.setAttribute("href", url);
    link.setAttribute("download", `bigquery_release_notes_${dateStr}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// Escape values for CSV compatibility
function escapeCSVField(val) {
    if (val === undefined || val === null) return '""';
    let str = String(val);
    str = str.replace(/"/g, '""');
    if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
        return `"${str}"`;
    }
    return str;
}

// Toggle page color scheme between dark and light modes
function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme') || 'dark';
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    
    document.documentElement.setAttribute('data-theme', newTheme);
    appState.theme = newTheme;
    localStorage.setItem('theme', newTheme);
    
    updateThemeIcon(newTheme);
}

// Update the theme toggle button icon and title based on active theme
function updateThemeIcon(theme) {
    const icon = elements.themeToggleBtn.querySelector('i');
    if (theme === 'light') {
        icon.className = 'fa-solid fa-moon';
        elements.themeToggleBtn.title = 'Switch to Dark Mode';
    } else {
        icon.className = 'fa-solid fa-sun';
        elements.themeToggleBtn.title = 'Switch to Light Mode';
    }
}
