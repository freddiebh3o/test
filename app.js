// Main application logic
let allItems = [];
let tradersData = null;
let filteredItems = [];

// DOM elements
let searchInput;
let itemTypeFilter;
let rarityFilter;
let filterCraftable;
let filterPurchasable;
let filterRecyclable;
let filterLootable;
let clearFiltersBtn;
let refreshDataBtn;
let loadingIndicator;
let resultsInfo;
let itemsGrid;
let itemModal;
let itemDetail;
let closeModal;

// Initialize app when DOM is loaded
document.addEventListener('DOMContentLoaded', async () => {
    initializeElements();
    attachEventListeners();
    await loadData();
});

// Initialize DOM element references
function initializeElements() {
    searchInput = document.getElementById('searchInput');
    itemTypeFilter = document.getElementById('itemTypeFilter');
    rarityFilter = document.getElementById('rarityFilter');
    filterCraftable = document.getElementById('filterCraftable');
    filterPurchasable = document.getElementById('filterPurchasable');
    filterRecyclable = document.getElementById('filterRecyclable');
    filterLootable = document.getElementById('filterLootable');
    clearFiltersBtn = document.getElementById('clearFilters');
    refreshDataBtn = document.getElementById('refreshData');
    loadingIndicator = document.getElementById('loadingIndicator');
    resultsInfo = document.getElementById('resultsInfo');
    itemsGrid = document.getElementById('itemsGrid');
    itemModal = document.getElementById('itemModal');
    itemDetail = document.getElementById('itemDetail');
    closeModal = document.querySelector('.close');
}

// Attach event listeners
function attachEventListeners() {
    // Search input with debounce
    let searchTimeout;
    searchInput.addEventListener('input', () => {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => {
            applyFilters();
        }, 300);
    });

    // Filter controls
    itemTypeFilter.addEventListener('change', applyFilters);
    rarityFilter.addEventListener('change', applyFilters);
    filterCraftable.addEventListener('change', applyFilters);
    filterPurchasable.addEventListener('change', applyFilters);
    filterRecyclable.addEventListener('change', applyFilters);
    filterLootable.addEventListener('change', applyFilters);

    // Clear filters button
    clearFiltersBtn.addEventListener('click', clearFilters);

    // Refresh data button
    refreshDataBtn.addEventListener('click', async () => {
        await loadData(true);
    });

    // Modal close
    closeModal.addEventListener('click', () => {
        itemModal.style.display = 'none';
    });

    // Close modal when clicking outside
    window.addEventListener('click', (event) => {
        if (event.target === itemModal) {
            itemModal.style.display = 'none';
        }
    });

    // Item card clicks (delegated event)
    itemsGrid.addEventListener('click', (event) => {
        const card = event.target.closest('.item-card');
        if (card) {
            const itemId = card.dataset.itemId;
            showItemDetail(itemId);
        }
    });
}

// Load data from cache or API
async function loadData(forceRefresh = false) {
    try {
        showLoading(true);

        const result = await dataCache.getData(forceRefresh);

        // Extract items array from the data structure
        if (result.items && result.items.data) {
            allItems = result.items.data;
        } else if (Array.isArray(result.items)) {
            allItems = result.items;
        } else {
            throw new Error('Invalid items data structure');
        }

        tradersData = result.traders;

        // Update cache age display
        if (result.fromCache) {
            console.log(`Data loaded from cache (${dataCache.getCacheAge()})`);
        } else {
            console.log('Data loaded from API');
        }

        // Populate item type filter
        populateItemTypeFilter();

        // Apply filters and display items
        applyFilters();

        showLoading(false);

        // Show success message
        if (forceRefresh) {
            showResultsInfo(`Data refreshed successfully! Loaded ${allItems.length} items.`, 'success');
        }
    } catch (error) {
        console.error('Error loading data:', error);
        showLoading(false);
        showResultsInfo('Error loading data. Please try again later.', 'error');
    }
}

// Show/hide loading indicator
function showLoading(show) {
    loadingIndicator.style.display = show ? 'block' : 'none';
    itemsGrid.style.display = show ? 'none' : 'grid';
}

// Populate item type filter dropdown
function populateItemTypeFilter() {
    const types = getUniqueItemTypes(allItems);

    // Clear existing options (except "All Types")
    itemTypeFilter.innerHTML = '<option value="">All Types</option>';

    // Add type options
    types.forEach(type => {
        const option = document.createElement('option');
        option.value = type;
        option.textContent = type;
        itemTypeFilter.appendChild(option);
    });
}

// Apply filters and update display
function applyFilters() {
    const searchTerm = searchInput.value.trim();

    const filters = {
        itemType: itemTypeFilter.value,
        rarity: rarityFilter.value,
        craftable: filterCraftable.checked,
        purchasable: filterPurchasable.checked,
        recyclable: filterRecyclable.checked,
        lootable: filterLootable.checked
    };

    // Filter items
    filteredItems = allItems.filter(item => {
        return matchesSearch(item, searchTerm) && matchesFilters(item, filters, tradersData);
    });

    // Update results info
    updateResultsInfo();

    // Display items
    displayItems();
}

// Update results information
function updateResultsInfo() {
    const total = allItems.length;
    const shown = filteredItems.length;

    let message = `Showing ${shown} of ${total} items`;

    if (shown < total) {
        message += ' (filtered)';
    }

    // Add cache age
    const cacheAge = dataCache.getCacheAge();
    message += ` • Last updated: ${cacheAge}`;

    showResultsInfo(message, 'info');
}

// Show results info message
function showResultsInfo(message, type = 'info') {
    resultsInfo.textContent = message;
    resultsInfo.style.display = 'block';

    // Change color based on type
    if (type === 'error') {
        resultsInfo.style.borderColor = '#f44336';
        resultsInfo.style.background = 'rgba(244, 67, 54, 0.1)';
    } else if (type === 'success') {
        resultsInfo.style.borderColor = '#4caf50';
        resultsInfo.style.background = 'rgba(76, 175, 80, 0.1)';
    } else {
        resultsInfo.style.borderColor = '#00d4ff';
        resultsInfo.style.background = 'rgba(0, 212, 255, 0.1)';
    }
}

// Display items in grid
function displayItems() {
    if (filteredItems.length === 0) {
        itemsGrid.innerHTML = '<div style="grid-column: 1/-1; text-align: center; padding: 60px 20px; color: #a0a0a0;"><h3>No items found</h3><p>Try adjusting your search or filters</p></div>';
        return;
    }

    // Create HTML for all items
    const html = filteredItems.map(item => createItemCard(item, tradersData)).join('');
    itemsGrid.innerHTML = html;
}

// Show item detail modal
function showItemDetail(itemId) {
    const item = allItems.find(i => i.id === itemId);
    if (!item) return;

    const detailHtml = createItemDetail(item, tradersData);
    itemDetail.innerHTML = detailHtml;
    itemModal.style.display = 'block';
}

// Clear all filters
function clearFilters() {
    searchInput.value = '';
    itemTypeFilter.value = '';
    rarityFilter.value = '';
    filterCraftable.checked = false;
    filterPurchasable.checked = false;
    filterRecyclable.checked = false;
    filterLootable.checked = false;

    applyFilters();
}

// Keyboard shortcuts
document.addEventListener('keydown', (event) => {
    // Escape key closes modal
    if (event.key === 'Escape' && itemModal.style.display === 'block') {
        itemModal.style.display = 'none';
    }

    // Ctrl/Cmd + K focuses search
    if ((event.ctrlKey || event.metaKey) && event.key === 'k') {
        event.preventDefault();
        searchInput.focus();
    }
});
