// Cache management for Arc Raiders data
const CACHE_KEYS = {
    ITEMS: 'arcRaidersItems',
    TRADERS: 'arcRaidersTraders',
    TIMESTAMP: 'arcRaidersTimestamp'
};

const API_BASE = 'https://metaforge.app/api/arc-raiders';
const CORS_PROXY = 'https://corsproxy.io/?'; // CORS proxy to bypass browser restrictions
const CACHE_DURATION = 24 * 60 * 60 * 1000; // 24 hours in milliseconds

class DataCache {
    constructor() {
        this.items = null;
        this.traders = null;
    }

    // Check if cache is valid (less than 24 hours old)
    isCacheValid() {
        const timestamp = localStorage.getItem(CACHE_KEYS.TIMESTAMP);
        if (!timestamp) return false;

        const cacheAge = Date.now() - parseInt(timestamp);
        return cacheAge < CACHE_DURATION;
    }

    // Load data from localStorage
    loadFromCache() {
        try {
            const itemsData = localStorage.getItem(CACHE_KEYS.ITEMS);
            const tradersData = localStorage.getItem(CACHE_KEYS.TRADERS);

            if (itemsData && tradersData) {
                this.items = JSON.parse(itemsData);
                this.traders = JSON.parse(tradersData);
                return true;
            }
        } catch (error) {
            console.error('Error loading from cache:', error);
        }
        return false;
    }

    // Save data to localStorage
    saveToCache() {
        try {
            localStorage.setItem(CACHE_KEYS.ITEMS, JSON.stringify(this.items));
            localStorage.setItem(CACHE_KEYS.TRADERS, JSON.stringify(this.traders));
            localStorage.setItem(CACHE_KEYS.TIMESTAMP, Date.now().toString());
            return true;
        } catch (error) {
            console.error('Error saving to cache:', error);
            return false;
        }
    }

    // Fetch items from API
    async fetchItems() {
        try {
            let allItems = [];
            let currentPage = 1;
            let hasMorePages = true;

            console.log('Fetching all items from API...');

            // Fetch all pages
            while (hasMorePages) {
                const url = `${API_BASE}/items?includeComponents=true&limit=100&page=${currentPage}`;
                const response = await fetch(`${CORS_PROXY}${encodeURIComponent(url)}`);

                if (!response.ok) {
                    throw new Error(`HTTP error! status: ${response.status}`);
                }

                const data = await response.json();

                // Add items from this page
                if (data.data && Array.isArray(data.data)) {
                    allItems = allItems.concat(data.data);
                    console.log(`Fetched page ${currentPage}: ${data.data.length} items (Total: ${allItems.length}/${data.pagination?.total || '?'})`);
                }

                // Check if there are more pages
                if (data.pagination && data.pagination.hasNextPage) {
                    currentPage++;
                    // Add a small delay to be respectful to the API
                    await new Promise(resolve => setTimeout(resolve, 200));
                } else {
                    hasMorePages = false;
                }
            }

            console.log(`Finished fetching all ${allItems.length} items`);

            // Return in the same format as the original API response
            return {
                data: allItems,
                pagination: {
                    total: allItems.length,
                    page: 1,
                    limit: allItems.length
                }
            };
        } catch (error) {
            console.error('Error fetching items:', error);
            throw error;
        }
    }

    // Fetch traders from API
    async fetchTraders() {
        try {
            const url = `${API_BASE}/traders`;
            const response = await fetch(`${CORS_PROXY}${encodeURIComponent(url)}`);

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const data = await response.json();
            return data;
        } catch (error) {
            console.error('Error fetching traders:', error);
            throw error;
        }
    }

    // Main method to get data (from cache or API)
    async getData(forceRefresh = false) {
        // Try to load from cache if not forcing refresh and cache is valid
        if (!forceRefresh && this.isCacheValid() && this.loadFromCache()) {
            console.log('Loaded data from cache');
            return {
                items: this.items,
                traders: this.traders,
                fromCache: true
            };
        }

        // Fetch fresh data from API
        console.log('Fetching fresh data from API...');
        try {
            const [itemsData, tradersData] = await Promise.all([
                this.fetchItems(),
                this.fetchTraders()
            ]);

            this.items = itemsData;
            this.traders = tradersData;

            // Save to cache
            this.saveToCache();

            return {
                items: this.items,
                traders: this.traders,
                fromCache: false
            };
        } catch (error) {
            // If API fails and we have cached data, use it
            if (this.loadFromCache()) {
                console.warn('API fetch failed, using cached data:', error);
                return {
                    items: this.items,
                    traders: this.traders,
                    fromCache: true,
                    error: error.message
                };
            }
            throw error;
        }
    }

    // Clear cache
    clearCache() {
        localStorage.removeItem(CACHE_KEYS.ITEMS);
        localStorage.removeItem(CACHE_KEYS.TRADERS);
        localStorage.removeItem(CACHE_KEYS.TIMESTAMP);
        this.items = null;
        this.traders = null;
    }

    // Get cache age in human-readable format
    getCacheAge() {
        const timestamp = localStorage.getItem(CACHE_KEYS.TIMESTAMP);
        if (!timestamp) return 'No cache';

        const ageMs = Date.now() - parseInt(timestamp);
        const ageHours = Math.floor(ageMs / (60 * 60 * 1000));
        const ageMinutes = Math.floor((ageMs % (60 * 60 * 1000)) / (60 * 1000));

        if (ageHours > 0) {
            return `${ageHours}h ${ageMinutes}m ago`;
        }
        return `${ageMinutes}m ago`;
    }
}

// Create global cache instance
const dataCache = new DataCache();
