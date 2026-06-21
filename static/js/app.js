// Application State
let releaseNotes = [];
let selectedUpdates = new Map(); // Map of uniqueId -> updateObject
let activeCategory = 'all';
let searchQuery = '';
const CHAR_LIMIT = 280;

// DOM Elements
const elements = {
    timeline: document.getElementById('releaseTimeline'),
    skeleton: document.getElementById('feedSkeleton'),
    emptyState: document.getElementById('emptyState'),
    staleAlert: document.getElementById('staleAlert'),
    refreshBtn: document.getElementById('refreshBtn'),
    refreshSpinner: document.getElementById('refreshSpinner'),
    refreshText: document.getElementById('refreshBtnText'),
    searchInput: document.getElementById('searchInput'),
    clearSearch: document.getElementById('clearSearch'),
    categoryFilters: document.getElementById('categoryFilters'),
    tweetQueuePanel: document.getElementById('tweetQueuePanel'),
    selectedCountBadge: document.getElementById('selectedCount'),
    composeBatchTweetBtn: document.getElementById('composeBatchTweetBtn'),
    lastUpdatedTime: document.getElementById('lastUpdatedTime'),
    statsSubtitle: document.getElementById('statsSubtitle'),
    filtersBanner: document.getElementById('filtersBanner'),
    filterText: document.getElementById('filterText'),
    clearFiltersBtn: document.getElementById('clearFiltersBtn'),
    resetFiltersBtn: document.getElementById('resetSearchFiltersBtn'),
    // Modal Elements
    tweetModal: document.getElementById('tweetModal'),
    tweetTextarea: document.getElementById('tweetTextarea'),
    closeModalBtn: document.getElementById('closeModalBtn'),
    charCounter: document.getElementById('charCounter'),
    charProgress: document.getElementById('charProgress'),
    charWarning: document.getElementById('charWarning'),
    copyTweetBtn: document.getElementById('copyTweetBtn'),
    postTweetBtn: document.getElementById('postTweetBtn'),
    sourceItemsPreview: document.getElementById('sourceItemsPreview'),
    templateTags: document.querySelectorAll('.template-tag'),
    toastContainer: document.getElementById('toastContainer')
};

// Modal Composer State
let composerUpdates = []; // Array of updates currently being composed
let activeTemplate = 'pro'; // Default template type

// Initialize progress ring configuration
const circle = elements.charProgress;
const radius = circle.r.baseVal.value;
const circumference = radius * 2 * Math.PI;
circle.style.strokeDasharray = `${circumference} ${circumference}`;
circle.style.strokeDashoffset = circumference;

// Initial Load
document.addEventListener('DOMContentLoaded', () => {
    fetchReleaseNotes();
    setupEventListeners();
});

// Setup Events
function setupEventListeners() {
    // Refresh feed
    elements.refreshBtn.addEventListener('click', () => fetchReleaseNotes(true));
    
    // Search input typing
    elements.searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.toLowerCase().trim();
        elements.clearSearch.style.display = searchQuery ? 'flex' : 'none';
        renderFeed();
    });

    // Clear search
    elements.clearSearch.addEventListener('click', () => {
        elements.searchInput.value = '';
        searchQuery = '';
        elements.clearSearch.style.display = 'none';
        renderFeed();
    });

    // Category button filters
    const categoryButtons = elements.categoryFilters.querySelectorAll('.category-btn');
    categoryButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            categoryButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            activeCategory = btn.dataset.category;
            renderFeed();
        });
    });

    // Batch compose tweet button
    elements.composeBatchTweetBtn.addEventListener('click', () => {
        openTweetComposer(Array.from(selectedUpdates.values()));
    });

    // Modal Close
    elements.closeModalBtn.addEventListener('click', closeTweetComposer);
    elements.tweetModal.addEventListener('click', (e) => {
        if (e.target === elements.tweetModal) closeTweetComposer();
    });

    // Modal templates
    elements.templateTags.forEach(tag => {
        tag.addEventListener('click', () => {
            elements.templateTags.forEach(t => t.classList.remove('active'));
            tag.classList.add('active');
            activeTemplate = tag.dataset.template;
            generateTweetText();
        });
    });

    // Textarea input
    elements.tweetTextarea.addEventListener('input', updateCharCounter);

    // Copy to clipboard
    elements.copyTweetBtn.addEventListener('click', () => {
        const text = elements.tweetTextarea.value;
        navigator.clipboard.writeText(text).then(() => {
            showToast('Tweet text copied to clipboard!', 'success');
        }).catch(err => {
            showToast('Failed to copy text: ' + err, 'error');
        });
    });

    // Post to X/Twitter (opens Web Intent)
    elements.postTweetBtn.addEventListener('click', () => {
        const text = encodeURIComponent(elements.tweetTextarea.value);
        const url = `https://twitter.com/intent/tweet?text=${text}`;
        window.open(url, '_blank', 'width=550,height=420');
        showToast('Redirected to X (Twitter) Web Intent!', 'success');
    });

    // Clear filters from banner
    elements.clearFiltersBtn.addEventListener('click', resetAllFilters);
    elements.resetFiltersBtn.addEventListener('click', resetAllFilters);
}

// Reset filters
function resetAllFilters() {
    elements.searchInput.value = '';
    searchQuery = '';
    elements.clearSearch.style.display = 'none';
    
    const categoryButtons = elements.categoryFilters.querySelectorAll('.category-btn');
    categoryButtons.forEach(b => b.classList.remove('active'));
    categoryButtons[0].classList.add('active'); // Set to 'All'
    activeCategory = 'all';
    
    renderFeed();
}

// Fetch Release Notes from API
async function fetchReleaseNotes(forceRefresh = false) {
    showLoading(true);
    elements.staleAlert.style.display = 'none';
    
    try {
        const refreshQuery = forceRefresh ? '?refresh=true' : '';
        const response = await fetch(`/api/release-notes${refreshQuery}`);
        const result = await response.json();
        
        if (result.status === 'success') {
            releaseNotes = result.data;
            
            // Render Cache Timestamp
            const updateDate = new Date(result.last_updated * 1000);
            elements.lastUpdatedTime.textContent = updateDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' (' + updateDate.toLocaleDateString() + ')';
            
            if (result.is_stale_fallback) {
                elements.staleAlert.style.display = 'flex';
            }
            
            renderFeed();
        } else {
            showToast('Error loading release notes: ' + result.message, 'error');
            elements.skeleton.style.display = 'none';
        }
    } catch (err) {
        console.error(err);
        showToast('Failed to fetch release notes from server.', 'error');
        elements.skeleton.style.display = 'none';
    } finally {
        showLoading(false);
    }
}

// Show/Hide Loading Spinner & Skeleton
function showLoading(isLoading) {
    if (isLoading) {
        elements.refreshSpinner.classList.add('spinner-active');
        elements.refreshText.textContent = 'Updating...';
        elements.refreshBtn.disabled = true;
        elements.skeleton.style.display = 'flex';
        elements.timeline.style.display = 'none';
        elements.emptyState.style.display = 'none';
    } else {
        elements.refreshSpinner.classList.remove('spinner-active');
        elements.refreshText.textContent = 'Refresh Feed';
        elements.refreshBtn.disabled = false;
        elements.skeleton.style.display = 'none';
        elements.timeline.style.display = 'flex';
    }
}

// Render the Timeline Feed based on Filters & Search
function renderFeed() {
    elements.timeline.innerHTML = '';
    
    let filteredCount = 0;
    let totalCount = 0;
    
    // Counters
    let counts = {
        all: 0,
        Feature: 0,
        Announcement: 0,
        Change: 0,
        Issue: 0,
        Breaking: 0
    };

    const dateGroupsHtml = [];

    // Filter and group release notes
    releaseNotes.forEach((entry, entryIdx) => {
        const dateStr = entry.date;
        const updates = entry.updates;
        const matchingUpdates = [];

        updates.forEach((update, updateIdx) => {
            totalCount++;
            
            // Evaluate Match Criteria
            const matchesCategory = (activeCategory === 'all' || update.type === activeCategory);
            const matchesSearch = (!searchQuery || 
                                   update.text.toLowerCase().includes(searchQuery) || 
                                   update.type.toLowerCase().includes(searchQuery) ||
                                   dateStr.toLowerCase().includes(searchQuery));
            
            // Build absolute statistics counters based on search query (so categories update count relative to search)
            const matchesSearchOnly = (!searchQuery || 
                                       update.text.toLowerCase().includes(searchQuery) || 
                                       update.type.toLowerCase().includes(searchQuery) ||
                                       dateStr.toLowerCase().includes(searchQuery));
            
            if (matchesSearchOnly) {
                counts.all++;
                if (counts.hasOwnProperty(update.type)) {
                    counts[update.type]++;
                }
            }

            if (matchesCategory && matchesSearch) {
                matchingUpdates.push({
                    index: updateIdx,
                    entryIndex: entryIdx,
                    data: update
                });
                filteredCount++;
            }
        });

        if (matchingUpdates.length > 0) {
            // Build Date group structure
            const dateObj = new Date(entry.updated);
            const monthShort = dateObj.toLocaleString('en-US', { month: 'short' });
            const dayNum = dateObj.getDate();
            
            let updatesCardsHtml = matchingUpdates.map(u => {
                const uniqueId = `up-${u.entryIndex}-${u.index}`;
                const isChecked = selectedUpdates.has(uniqueId) ? 'checked' : '';
                
                return `
                    <div class="update-card" data-id="${uniqueId}" data-type="${u.data.type}">
                        <div class="card-header">
                            <div class="card-meta">
                                <label class="checkbox-container" title="Select for batch tweet">
                                    <input type="checkbox" class="update-checkbox" data-id="${uniqueId}" ${isChecked}>
                                    <span class="checkmark"></span>
                                </label>
                                <span class="badge badge-${u.data.type.toLowerCase()}">${u.data.type}</span>
                            </div>
                            <div class="card-actions">
                                <button class="icon-btn copy-card-btn" title="Copy update text">
                                    <span class="material-symbols-outlined">content_copy</span>
                                </button>
                                <button class="icon-btn tweet-card-btn" title="Tweet this update">
                                    <svg viewBox="0 0 24 24" class="x-logo-svg" width="16" height="16">
                                        <path fill="currentColor" d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                                    </svg>
                                </button>
                            </div>
                        </div>
                        <div class="card-body">
                            ${u.data.content_html}
                        </div>
                        <div class="card-footer">
                            <a href="${entry.link}" target="_blank" class="source-link">
                                <span class="material-symbols-outlined">open_in_new</span>
                                <span>Official Release Notes</span>
                            </a>
                        </div>
                    </div>
                `;
            }).join('');

            dateGroupsHtml.push(`
                <div class="date-group">
                    <div class="date-header">
                        <h3>${monthShort} ${dayNum}</h3>
                        <p>${dateObj.getFullYear()}</p>
                    </div>
                    <div class="date-updates">
                        ${updatesCardsHtml}
                    </div>
                </div>
            `);
        }
    });

    // Update count labels in sidebar
    Object.keys(counts).forEach(cat => {
        const countEl = document.getElementById(`count-${cat.toLowerCase()}`);
        if (countEl) countEl.textContent = counts[cat];
    });

    // Update title statistics
    elements.statsSubtitle.textContent = `Showing ${filteredCount} updates of ${totalCount} total`;

    // Toggle banners / empty state
    if (activeCategory !== 'all' || searchQuery) {
        elements.filtersBanner.style.display = 'flex';
        let desc = [];
        if (activeCategory !== 'all') desc.push(`category: ${activeCategory}`);
        if (searchQuery) desc.push(`keyword: "${searchQuery}"`);
        elements.filterText.textContent = `Filtered updates (${desc.join(', ')})`;
    } else {
        elements.filtersBanner.style.display = 'none';
    }

    if (filteredCount === 0) {
        elements.emptyState.style.display = 'flex';
        elements.timeline.style.display = 'none';
    } else {
        elements.emptyState.style.display = 'none';
        elements.timeline.style.display = 'flex';
        elements.timeline.innerHTML = dateGroupsHtml.join('');
        
        // Attach Card level event listeners
        attachCardListeners();
    }
}

// Attach event handlers inside generated cards
function attachCardListeners() {
    const cards = elements.timeline.querySelectorAll('.update-card');
    cards.forEach(card => {
        const uniqueId = card.dataset.id;
        const indices = uniqueId.split('-'); // ["up", "entryIdx", "updateIdx"]
        const entryIdx = parseInt(indices[1]);
        const updateIdx = parseInt(indices[2]);
        const entry = releaseNotes[entryIdx];
        const update = entry.updates[updateIdx];
        
        // Package details for referencing later
        const updateObj = {
            id: uniqueId,
            date: entry.date,
            link: entry.link,
            type: update.type,
            text: update.text
        };

        // Checkbox interaction
        const checkbox = card.querySelector('.update-checkbox');
        checkbox.addEventListener('change', (e) => {
            if (e.target.checked) {
                selectedUpdates.set(uniqueId, updateObj);
                card.classList.add('selected');
            } else {
                selectedUpdates.delete(uniqueId);
                card.classList.remove('selected');
            }
            updateTweetQueue();
        });

        // Copy button click
        card.querySelector('.copy-card-btn').addEventListener('click', () => {
            navigator.clipboard.writeText(updateObj.text).then(() => {
                showToast('Copied update details!', 'success');
            });
        });

        // Single Tweet button click
        card.querySelector('.tweet-card-btn').addEventListener('click', () => {
            openTweetComposer([updateObj]);
        });
    });
}

// Update the Selected Tweet Queue Drawer UI
function updateTweetQueue() {
    const count = selectedUpdates.size;
    elements.selectedCountBadge.textContent = `${count} selected`;
    elements.composeBatchTweetBtn.disabled = count === 0;
}

// Open Composer Modal
function openTweetComposer(updates) {
    composerUpdates = updates;
    
    // Render Sources Preview
    elements.sourceItemsPreview.innerHTML = updates.map(u => `
        <div class="source-item-row">
            <span class="badge badge-${u.type.toLowerCase()} source-type">${u.type}</span>
            <span><strong>${u.date}</strong> - ${u.text.substring(0, 80)}...</span>
        </div>
    `).join('');
    
    // Set first template tag active
    elements.templateTags.forEach(t => t.classList.remove('active'));
    elements.templateTags[0].classList.add('active');
    activeTemplate = 'pro';

    generateTweetText();
    
    elements.tweetModal.classList.add('open');
    elements.tweetTextarea.focus();
}

// Close Composer Modal
function closeTweetComposer() {
    elements.tweetModal.classList.remove('open');
}

// Generate Tweet string according to template styling and limits
function generateTweetText() {
    if (composerUpdates.length === 0) return;
    
    let tweetText = "";
    
    if (composerUpdates.length === 1) {
        // Single update tweet formatting
        const u = composerUpdates[0];
        // Clean up URL parameters to fit in tweet nicely
        const cleanLink = u.link.split('?')[0]; 
        
        // Truncate length
        const metaLength = `🚀 BigQuery  ():  ${cleanLink} #BigQuery #GCP`.length + u.type.length + u.date.length;
        const availableTextLen = CHAR_LIMIT - metaLength - 5;
        let snippet = u.text;
        if (snippet.length > availableTextLen) {
            snippet = snippet.substring(0, availableTextLen) + "...";
        }

        if (activeTemplate === 'pro') {
            tweetText = `💼 BigQuery ${u.type} (${u.date}): ${snippet}\n\nRead more: ${cleanLink} #BigQuery #GoogleCloud`;
        } else if (activeTemplate === 'excited') {
            tweetText = `🚀 New BigQuery ${u.type}! ${snippet}\n\nDetails here: ${cleanLink} #BigQuery #GCP #DataEngineering`;
        } else { // short
            tweetText = `⚡ ${u.date} BigQuery ${u.type}:\n${snippet}\n${cleanLink}`;
        }
    } else {
        // Batch updates formatting
        const dateSet = new Set(composerUpdates.map(u => u.date));
        const datesTitle = dateSet.size === 1 ? Array.from(dateSet)[0] : 'Latest';
        const cleanLink = composerUpdates[0].link.split('?')[0];

        let intro = `🚀 BigQuery Updates (${datesTitle}):\n`;
        let footer = `\nDetails: ${cleanLink} #BigQuery #GCP`;
        
        let itemsText = "";
        composerUpdates.forEach((u, idx) => {
            const itemStr = `${idx + 1}. [${u.type}] ${u.text}\n`;
            itemsText += itemStr;
        });

        // Let's truncate items if it overflows 280
        const totalMetaLen = intro.length + footer.length;
        const remainingSpace = CHAR_LIMIT - totalMetaLen;
        
        if (itemsText.length > remainingSpace) {
            // Truncate batch list items individually or collectively
            itemsText = "";
            composerUpdates.forEach((u, idx) => {
                const maxItemLen = Math.floor(remainingSpace / composerUpdates.length) - 8;
                let cleanText = u.text;
                if (cleanText.length > maxItemLen) {
                    cleanText = cleanText.substring(0, maxItemLen) + "...";
                }
                itemsText += `${idx + 1}. [${u.type}] ${cleanText}\n`;
            });
        }
        
        tweetText = intro + itemsText + footer;
    }
    
    elements.tweetTextarea.value = tweetText;
    updateCharCounter();
}

// Update Character Count Ring and warning texts
function updateCharCounter() {
    const text = elements.tweetTextarea.value;
    const len = text.length;
    const remaining = CHAR_LIMIT - len;
    
    elements.charCounter.textContent = remaining;
    
    // Progress Ring color updates
    const pct = Math.min(len / CHAR_LIMIT, 1);
    const offset = circumference - (pct * circumference);
    elements.charProgress.style.strokeDashoffset = offset;
    
    // Status text colors
    elements.charCounter.classList.remove('warning', 'danger');
    if (remaining <= 30 && remaining > 0) {
        elements.charCounter.classList.add('warning');
        elements.charProgress.style.stroke = '#f59e0b';
    } else if (remaining <= 0) {
        elements.charCounter.classList.add('danger');
        elements.charProgress.style.stroke = '#ef4444';
    } else {
        elements.charProgress.style.stroke = '#3b82f6';
    }

    // Toggle button disable if text is blank or exceeds limit
    const isExceeded = remaining < 0 || len === 0;
    elements.postTweetBtn.disabled = isExceeded;
    elements.charWarning.style.display = remaining < 0 ? 'inline' : 'none';
}

// Toast Alert Manager
function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    const icon = type === 'success' ? 'check_circle' : 'error';
    
    toast.innerHTML = `
        <span class="material-symbols-outlined toast-icon">${icon}</span>
        <span class="toast-text">${message}</span>
    `;
    
    elements.toastContainer.appendChild(toast);
    
    // Animate slide in
    setTimeout(() => toast.classList.add('show'), 10);
    
    // Auto dismiss
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 3500);
}
