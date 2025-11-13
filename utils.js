// Utility functions for Arc Raiders app

// Get all item sources (how to obtain the item)
function getItemSources(item, tradersData) {
    const sources = {
        craft: null,
        buy: [],
        drop: [],
        recycle: []
    };

    // Crafting
    if (item.components && item.components.length > 0) {
        sources.craft = {
            workbench: item.workbench,
            materials: item.components
        };
    }

    // Trading - need to search through traders data
    if (tradersData && tradersData.data) {
        for (const [traderName, items] of Object.entries(tradersData.data)) {
            const soldItem = items.find(i => i.id === item.id);
            if (soldItem) {
                sources.buy.push({
                    trader: traderName,
                    price: soldItem.trader_price || soldItem.value * 3 // Use trader_price or estimate
                });
            }
        }
    }

    // Also check sold_by field if it exists
    if (item.sold_by && item.sold_by.length > 0) {
        item.sold_by.forEach(sale => {
            // Check if this trader isn't already added
            if (!sources.buy.find(b => b.trader === sale.trader_name)) {
                sources.buy.push({
                    trader: sale.trader_name,
                    price: sale.price
                });
            }
        });
    }

    // Drops
    if (item.dropped_by && item.dropped_by.length > 0) {
        sources.drop = item.dropped_by.map(drop => ({
            arc: drop.arc.name,
            icon: drop.arc.icon
        }));
    }

    // Recycling from other items
    if (item.recycle_from && item.recycle_from.length > 0) {
        sources.recycle = item.recycle_from;
    }

    return sources;
}

// Check if item matches search term
function matchesSearch(item, searchTerm) {
    if (!searchTerm) return true;

    const term = searchTerm.toLowerCase();
    const name = item.name.toLowerCase();
    const description = (item.description || '').toLowerCase();
    const itemType = (item.item_type || '').toLowerCase();

    return name.includes(term) || description.includes(term) || itemType.includes(term);
}

// Check if item matches filters
function matchesFilters(item, filters, tradersData) {
    // Item type filter
    if (filters.itemType && item.item_type !== filters.itemType) {
        return false;
    }

    // Rarity filter
    if (filters.rarity && item.rarity !== filters.rarity) {
        return false;
    }

    // Craftable filter
    if (filters.craftable && (!item.components || item.components.length === 0)) {
        return false;
    }

    // Purchasable filter
    if (filters.purchasable) {
        const sources = getItemSources(item, tradersData);
        if (sources.buy.length === 0) {
            return false;
        }
    }

    // Recyclable filter
    if (filters.recyclable && (!item.recycle_components || item.recycle_components.length === 0)) {
        return false;
    }

    // Lootable filter
    if (filters.lootable && (!item.dropped_by || item.dropped_by.length === 0)) {
        return false;
    }

    return true;
}

// Get all unique item types from items array
function getUniqueItemTypes(items) {
    const types = new Set();
    items.forEach(item => {
        if (item.item_type) {
            types.add(item.item_type);
        }
    });
    return Array.from(types).sort();
}

// Format currency value
function formatCurrency(value) {
    return value.toLocaleString();
}

// Get rarity color class
function getRarityClass(rarity) {
    return `rarity-${rarity}`;
}

// Create item card HTML
function createItemCard(item, tradersData) {
    const sources = getItemSources(item, tradersData);
    const tags = [];

    if (sources.craft) tags.push('<span class="tag craftable">Craftable</span>');
    if (sources.buy.length > 0) tags.push('<span class="tag purchasable">Purchasable</span>');
    if (sources.drop.length > 0) tags.push('<span class="tag lootable">Lootable</span>');
    if (item.recycle_components && item.recycle_components.length > 0) {
        tags.push('<span class="tag recyclable">Recyclable</span>');
    }

    return `
        <div class="item-card ${getRarityClass(item.rarity)}" data-item-id="${item.id}">
            <div class="item-header">
                <img src="${item.icon}" alt="${item.name}" class="item-icon" loading="lazy" />
                <div class="item-info">
                    <h3>${item.name}</h3>
                    <div class="item-rarity ${item.rarity}">${item.rarity}</div>
                    <div class="item-type">${item.item_type}</div>
                </div>
            </div>
            <div class="item-description">${item.description || 'No description available.'}</div>
            <div class="item-tags">
                ${tags.join('')}
            </div>
        </div>
    `;
}

// Create detailed item view HTML
function createItemDetail(item, tradersData) {
    const sources = getItemSources(item, tradersData);

    let html = `
        <div class="item-header">
            <img src="${item.icon}" alt="${item.name}" class="item-icon" loading="lazy" />
            <div class="item-info">
                <h3>${item.name}</h3>
                <div class="item-rarity ${item.rarity}">${item.rarity} ${item.item_type}</div>
            </div>
        </div>
        <div class="item-description">${item.description || 'No description available.'}</div>
        <div class="value-display">Base Value: ${formatCurrency(item.value)} credits</div>
    `;

    // How to obtain section
    html += '<div class="detail-section"><h4>How to Obtain</h4>';

    // Crafting
    if (sources.craft) {
        html += '<div style="margin-bottom: 20px;">';
        html += '<h5 style="color: #4caf50; margin-bottom: 10px;">Craft</h5>';
        if (sources.craft.workbench) {
            html += `<div class="workbench-info">Workbench: ${sources.craft.workbench}</div>`;
        }
        html += '<div class="material-list">';
        sources.craft.materials.forEach(mat => {
            html += `
                <div class="material-item">
                    <img src="${mat.component.icon}" alt="${mat.component.name}" />
                    <div class="material-info">
                        <div class="material-name">${mat.component.name}</div>
                        <div class="material-rarity ${mat.component.rarity}">${mat.component.rarity}</div>
                    </div>
                    <div class="material-quantity">x${mat.quantity}</div>
                </div>
            `;
        });
        html += '</div></div>';
    }

    // Trading
    if (sources.buy.length > 0) {
        html += '<div style="margin-bottom: 20px;">';
        html += '<h5 style="color: #ffc107; margin-bottom: 10px;">Purchase</h5>';
        html += '<div class="trader-list">';
        sources.buy.forEach(trade => {
            html += `
                <div class="trader-item">
                    <div class="trader-info">
                        <div class="trader-name">Trader: ${trade.trader}</div>
                        <div class="trader-price">${formatCurrency(trade.price)} credits</div>
                    </div>
                </div>
            `;
        });
        html += '</div></div>';
    }

    // Drops
    if (sources.drop.length > 0) {
        html += '<div style="margin-bottom: 20px;">';
        html += '<h5 style="color: #9c27b0; margin-bottom: 10px;">Loot</h5>';
        html += '<div class="arc-list">';
        sources.drop.forEach(drop => {
            html += `
                <div class="arc-item">
                    <img src="${drop.icon}" alt="${drop.arc}" />
                    <div class="arc-info">
                        <div class="arc-name">${drop.arc}</div>
                    </div>
                </div>
            `;
        });
        html += '</div></div>';
    }

    // Recycling from other items
    if (sources.recycle.length > 0) {
        html += '<div style="margin-bottom: 20px;">';
        html += '<h5 style="color: #2196f3; margin-bottom: 10px;">Recycle From</h5>';
        html += '<div class="material-list">';
        sources.recycle.forEach(rec => {
            html += `
                <div class="material-item">
                    <img src="${rec.item.icon}" alt="${rec.item.name}" />
                    <div class="material-info">
                        <div class="material-name">${rec.item.name}</div>
                        <div class="material-rarity ${rec.item.rarity}">${rec.item.rarity}</div>
                    </div>
                    <div class="material-quantity">x${rec.quantity}</div>
                </div>
            `;
        });
        html += '</div></div>';
    }

    if (!sources.craft && sources.buy.length === 0 && sources.drop.length === 0 && sources.recycle.length === 0) {
        html += '<div class="no-data">No obtainment methods found.</div>';
    }

    html += '</div>';

    // What you can craft with this
    if (item.used_in && item.used_in.length > 0) {
        html += '<div class="detail-section"><h4>Used to Craft</h4>';
        html += '<div class="material-list">';
        item.used_in.forEach(use => {
            html += `
                <div class="material-item">
                    <img src="${use.item.icon}" alt="${use.item.name}" />
                    <div class="material-info">
                        <div class="material-name">${use.item.name}</div>
                        <div class="material-rarity ${use.item.rarity}">${use.item.rarity}</div>
                    </div>
                    <div class="material-quantity">x${use.quantity}</div>
                </div>
            `;
        });
        html += '</div></div>';
    }

    // Recycling output
    if (item.recycle_components && item.recycle_components.length > 0) {
        html += '<div class="detail-section"><h4>Recycle Into</h4>';
        html += '<div class="material-list">';
        item.recycle_components.forEach(rec => {
            html += `
                <div class="material-item">
                    <img src="${rec.component.icon}" alt="${rec.component.name}" />
                    <div class="material-info">
                        <div class="material-name">${rec.component.name}</div>
                        <div class="material-rarity ${rec.component.rarity}">${rec.component.rarity}</div>
                    </div>
                    <div class="material-quantity">x${rec.quantity}</div>
                </div>
            `;
        });
        html += '</div></div>';
    }

    // Flavor text
    if (item.flavor_text) {
        html += `<div class="detail-section"><h4>Lore</h4><p style="font-style: italic; color: #c0c0c0;">${item.flavor_text}</p></div>`;
    }

    return html;
}
