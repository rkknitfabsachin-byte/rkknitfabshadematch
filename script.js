// ============================================================================
// SHADE MATCH DASHBOARD V2 - LIGHT EDITION CLIENT SCRIPT
// ============================================================================

const API_URL = 'https://script.google.com/macros/s/AKfycbxLHcXlPWjFsenVsUuo5zfwlB9VdQvEIeGTRzOn_ZbKVc8QM19n6vXaqOA9Sh5zILSL6w/exec';

let allLots = [];
let activeFilters = {
    search: '',
    item: null,
    party: null,
    dyeingHouse: null
};

document.addEventListener('DOMContentLoaded', () => {
    loadLots();

    // Close open dropdowns when clicking outside
    window.addEventListener('click', (e) => {
        if (!e.target.closest('.chip')) {
            closeAllDropdowns();
        }
    });
});

async function loadLots() {
    showLoader(true);
    try {
        const response = await fetch(API_URL);
        const result = await response.json();

        if (result.success) {
            if (result.v === 2 && Array.isArray(result.data)) {
                // Map compact array tuples: [rowIndex, lotNo, item, color, party, dyeingHouse, roll, weight, sheetName]
                allLots = result.data.map(r => ({
                    rowIndex: r[0],
                    lotNo: r[1],
                    item: r[2],
                    color: r[3],
                    party: r[4],
                    dyeingHouse: r[5],
                    roll: r[6],
                    weight: r[7],
                    sheetName: r[8] || 'FMS'
                }));
            } else if (Array.isArray(result.data)) {
                allLots = result.data;
            } else {
                allLots = [];
            }

            updateSummaryStats();
            populateDropdowns();
            applyFilters();
        } else {
            handleError(result.error || 'Unknown error occurred while reading Google Sheet.');
        }
    } catch (err) {
        handleError('Failed to connect to Apps Script API. Please verify network connection or API URL.');
    } finally {
        showLoader(false);
    }
}

function updateSummaryStats() {
    const totalPending = allLots.length;
    const uniqueParties = new Set(allLots.map(l => l.party).filter(p => p && p !== 'N/A')).size;
    const uniqueDyeing = new Set(allLots.map(l => l.dyeingHouse).filter(d => d && d !== 'N/A')).size;

    const pendingElem = document.getElementById('pendingCount');
    const partyElem = document.getElementById('partyCount');
    const dyeingElem = document.getElementById('dyeingCount');

    if (pendingElem) pendingElem.innerText = totalPending;
    if (partyElem) partyElem.innerText = uniqueParties;
    if (dyeingElem) dyeingElem.innerText = uniqueDyeing;
}

function populateDropdowns() {
    const parties = [...new Set(allLots.map(l => l.party).filter(p => p && p !== 'N/A'))].sort();
    const dyeingHouses = [...new Set(allLots.map(l => l.dyeingHouse).filter(d => d && d !== 'N/A'))].sort();
    const items = [...new Set(allLots.map(l => l.item).filter(i => i && i !== 'N/A'))].sort();

    renderDropdown('partyMenu', parties, 'party');
    renderDropdown('dyeingMenu', dyeingHouses, 'dyeingHouse');
    renderDropdown('itemMenu', items, 'item');
}

function renderDropdown(menuId, items, filterType) {
    const menu = document.getElementById(menuId);
    if (!menu) return;
    menu.innerHTML = '';

    const allOption = document.createElement('div');
    allOption.className = 'dropdown-item';
    if (!activeFilters[filterType]) allOption.classList.add('selected');
    allOption.innerText = 'All Options';
    allOption.onclick = (e) => {
        e.stopPropagation();
        setFilter(filterType, null);
        closeAllDropdowns();
    };
    menu.appendChild(allOption);

    items.forEach(item => {
        const itemDiv = document.createElement('div');
        itemDiv.className = 'dropdown-item';
        if (activeFilters[filterType] === item) itemDiv.classList.add('selected');
        itemDiv.innerText = item;
        itemDiv.onclick = (e) => {
            e.stopPropagation();
            setFilter(filterType, item);
            closeAllDropdowns();
        };
        menu.appendChild(itemDiv);
    });
}

function toggleDropdown(menuId, event) {
    event.stopPropagation();
    const menu = document.getElementById(menuId);
    if (!menu) return;
    const isHidden = menu.classList.contains('hidden');
    closeAllDropdowns();
    if (isHidden) menu.classList.remove('hidden');
}

function closeAllDropdowns() {
    document.querySelectorAll('.dropdown-menu').forEach(m => m.classList.add('hidden'));
}

function applyFilters() {
    const searchQuery = (document.getElementById('searchInput').value || '').toLowerCase().trim();
    activeFilters.search = searchQuery;

    const searchTerms = searchQuery ? searchQuery.split(/\s+/) : [];

    const filtered = allLots.filter(lot => {
        const searchPool = [
            lot.lotNo,
            lot.party,
            lot.dyeingHouse,
            lot.item,
            lot.color,
            lot.roll,
            lot.weight,
            lot.sheetName
        ].map(v => String(v || '').toLowerCase()).join(' | ');

        const matchesSearch = searchTerms.length === 0 || searchTerms.every(term => searchPool.includes(term));
        const matchesItem = !activeFilters.item || lot.item === activeFilters.item;
        const matchesParty = !activeFilters.party || lot.party === activeFilters.party;
        const matchesDyeing = !activeFilters.dyeingHouse || lot.dyeingHouse === activeFilters.dyeingHouse;

        return matchesSearch && matchesItem && matchesParty && matchesDyeing;
    });

    const showingElem = document.getElementById('showingCount');
    if (showingElem) showingElem.innerText = filtered.length;

    renderLots(filtered);
    updateFilterUI();
}

function renderLots(lots) {
    const listContainer = document.getElementById('lotsList');
    const emptyState = document.getElementById('emptyState');

    listContainer.innerHTML = '';

    if (!lots || lots.length === 0) {
        emptyState.classList.remove('hidden');
        return;
    }

    emptyState.classList.add('hidden');

    const fragment = document.createDocumentFragment();
    lots.forEach(lot => {
        const card = createLotCard(lot);
        fragment.appendChild(card);
    });
    listContainer.appendChild(fragment);
}

function escapeHtml(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function createLotCard(lot) {
    const card = document.createElement('div');
    card.className = 'lot-card';
    card.id = `card-${lot.rowIndex}`;

    const partyEsc = escapeHtml(lot.party);
    const dyeingEsc = escapeHtml(lot.dyeingHouse);
    const itemEsc = escapeHtml(lot.item);

    card.innerHTML = `
        <div class="card-header">
            <div class="lot-number">
                <span>#${escapeHtml(lot.lotNo)}</span>
            </div>
            <div class="badges-container">
                <span class="tag-badge tag-party" id="party-tag-${lot.rowIndex}">
                    👤 ${partyEsc || 'N/A'}
                </span>
                <span class="tag-badge tag-dyeing" id="dyeing-tag-${lot.rowIndex}">
                    🏭 ${dyeingEsc || 'N/A'}
                </span>
            </div>
        </div>

        <div class="card-details">
            <div class="detail-item">
                <label>Item</label>
                <span class="clickable" id="item-link-${lot.rowIndex}">${itemEsc || '-'}</span>
            </div>
            <div class="detail-item">
                <label>Color / Shade</label>
                <span>${escapeHtml(lot.color) || '-'}</span>
            </div>
            <div class="detail-item">
                <label>Rolls</label>
                <span>${escapeHtml(lot.roll) || '-'}</span>
            </div>
            <div class="detail-item">
                <label>Weight</label>
                <span>${escapeHtml(lot.weight) ? escapeHtml(lot.weight) + ' kg' : '-'}</span>
            </div>
        </div>

        <div class="card-actions" id="actions-${lot.rowIndex}">
            <button class="btn-action btn-pass" id="pass-${lot.rowIndex}">
                ✅ PASS
            </button>
            <button class="btn-action btn-fail" id="fail-${lot.rowIndex}">
                ❌ FAIL
            </button>
        </div>
    `;

    // Attach Event Handlers securely
    card.querySelector(`#party-tag-${lot.rowIndex}`).onclick = () => setFilter('party', lot.party);
    card.querySelector(`#dyeing-tag-${lot.rowIndex}`).onclick = () => setFilter('dyeingHouse', lot.dyeingHouse);
    card.querySelector(`#item-link-${lot.rowIndex}`).onclick = () => setFilter('item', lot.item);
    card.querySelector(`#pass-${lot.rowIndex}`).onclick = () => updateStatus(lot.rowIndex, 'pass', lot.sheetName);
    card.querySelector(`#fail-${lot.rowIndex}`).onclick = () => updateStatus(lot.rowIndex, 'fail', lot.sheetName);

    return card;
}

function setFilter(type, value) {
    activeFilters[type] = value;
    const chipId = type === 'party' ? 'partyChip' : (type === 'dyeingHouse' ? 'dyeingChip' : (type === 'item' ? 'itemChip' : null));
    if (chipId) {
        const chip = document.getElementById(chipId);
        if (chip) {
            chip.classList.toggle('active', !!value);
            const labelSpan = chip.querySelector('span:first-child');
            if (labelSpan) {
                const baseLabel = type === 'party' ? 'Party' : (type === 'dyeingHouse' ? 'Dyeing House' : 'Item');
                labelSpan.innerText = value ? `${baseLabel}: ${value}` : baseLabel;
            }
        }
    }
    applyFilters();
}

function clearFilter(type) {
    setFilter(type, null);
}

function clearAllFilters() {
    activeFilters = { search: '', item: null, party: null, dyeingHouse: null };
    document.getElementById('searchInput').value = '';
    ['party', 'dyeingHouse', 'item'].forEach(type => setFilter(type, null));
    applyFilters();
}

function updateFilterUI() {
    const bar = document.getElementById('activeFiltersBar');
    if (!bar) return;
    bar.innerHTML = '';

    let hasActive = false;
    ['item', 'party', 'dyeingHouse'].forEach(type => {
        if (activeFilters[type]) {
            hasActive = true;
            const badge = document.createElement('div');
            badge.className = 'filter-badge';
            const label = type === 'dyeingHouse' ? 'Dyeing' : type.charAt(0).toUpperCase() + type.slice(1);
            badge.innerHTML = `
                <span>${label}:</span>
                <strong>${escapeHtml(activeFilters[type])}</strong>
                <span style="font-weight: 800; cursor: pointer; margin-left: 2px;" class="rm-btn">✕</span>
            `;
            badge.querySelector('.rm-btn').onclick = () => clearFilter(type);
            bar.appendChild(badge);
        }
    });

    if (hasActive) {
        const clearBtn = document.createElement('div');
        clearBtn.className = 'clear-btn';
        clearBtn.innerText = 'CLEAR ALL';
        clearBtn.onclick = clearAllFilters;
        bar.appendChild(clearBtn);
        bar.classList.remove('hidden');
    } else {
        bar.classList.add('hidden');
    }
}

async function updateStatus(rowIndex, status, sheetName) {
    const actions = document.getElementById(`actions-${rowIndex}`);
    const card = document.getElementById(`card-${rowIndex}`);

    if (actions) {
        actions.style.opacity = '0.4';
        actions.style.pointerEvents = 'none';
    }

    // Optimistic UI Update: animate card exit immediately
    if (card) {
        card.style.transform = 'scale(0.92) translateY(-6px)';
        card.style.opacity = '0.3';
    }

    try {
        const updateUrl = `${API_URL}?action=update&rowIndex=${encodeURIComponent(rowIndex)}&status=${encodeURIComponent(status)}&sheet=${encodeURIComponent(sheetName)}`;
        const response = await fetch(updateUrl);
        const result = await response.json();

        if (result.success) {
            showToast(`Row #${rowIndex} marked as ${status.toUpperCase()} ✅`);
            if (card) {
                card.style.transform = 'scale(0.85) translateY(10px)';
                card.style.opacity = '0';
            }
            setTimeout(() => {
                allLots = allLots.filter(l => !(l.rowIndex === rowIndex && l.sheetName === sheetName));
                updateSummaryStats();
                populateDropdowns();
                applyFilters();
            }, 250);
        } else {
            throw new Error(result.error || 'Server error while setting status');
        }
    } catch (err) {
        handleError(err.message);
        // Revert card state on error
        if (card) {
            card.style.transform = 'none';
            card.style.opacity = '1';
        }
        if (actions) {
            actions.style.opacity = '1';
            actions.style.pointerEvents = 'auto';
        }
    }
}

function showLoader(show) {
    const loader = document.getElementById('loader');
    if (loader) loader.classList.toggle('hidden', !show);
}

function showToast(message) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.innerText = message;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3000);
}

function handleError(error) {
    console.error(error);
    showToast('Error: ' + error);
}
