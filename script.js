// CONFIGURATION
const API_URL = 'https://script.google.com/macros/s/AKfycbzyknwL450OSydt-WQJ5elL1ntG_rgtt4qNUCJAdco3z8dEYf81--Uq3gjjp5u8pA1nfA/exec';

let allLots = [];
let activeFilters = {
    search: '',
    item: null,
    party: null,
    dyeingHouse: null
};

document.addEventListener('DOMContentLoaded', () => {
    loadLots();
    
    // Close dropdowns when clicking outside
    window.addEventListener('click', (e) => {
        if (!e.target.closest('.filter-chip')) {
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
            // "Latest First" - Reverse the array since latest are at bottom
            allLots = result.data.reverse();
            populateDropdowns();
            applyFilters();
        } else {
            handleError(result.error);
        }
    } catch (err) {
        handleError('Failed to fetch data. Check API_URL and Network Connection.');
    } finally {
        showLoader(false);
    }
}

function populateDropdowns() {
    const parties = [...new Set(allLots.map(l => l.party).filter(p => p))].sort();
    const dyeingHouses = [...new Set(allLots.map(l => l.dyeingHouse).filter(d => d))].sort();

    renderDropdown('partyMenu', parties, 'party');
    renderDropdown('dyeingMenu', dyeingHouses, 'dyeingHouse');
}

function renderDropdown(id, items, type) {
    const menu = document.getElementById(id);
    menu.innerHTML = '<div class="dropdown-item" onclick="setFilter(\'' + type + '\', null)">All</div>';
    
    items.forEach(item => {
        const div = document.createElement('div');
        div.className = 'dropdown-item';
        if (activeFilters[type] === item) div.classList.add('selected');
        div.innerText = item;
        div.onclick = (e) => {
            e.stopPropagation();
            setFilter(type, item);
            closeAllDropdowns();
        };
        menu.appendChild(div);
    });
}

function toggleDropdown(id, event) {
    event.stopPropagation();
    const menu = document.getElementById(id);
    const wasHidden = menu.classList.contains('hidden');
    closeAllDropdowns();
    if (wasHidden) menu.classList.remove('hidden');
}

function closeAllDropdowns() {
    document.querySelectorAll('.dropdown-menu').forEach(m => m.classList.add('hidden'));
}

function applyFilters() {
    const searchQuery = document.getElementById('searchInput').value.toLowerCase();
    activeFilters.search = searchQuery;

    const filtered = allLots.filter(lot => {
        // Universal Search: Exhaustive check of all data fields
        const searchableFields = [
            lot.lotNo,
            lot.party,
            lot.dyeingHouse,
            lot.item,
            lot.color,
            lot.roll,
            lot.weight,
            lot.sheetName
        ];
        
        const searchPool = searchableFields
            .map(field => String(field || '').toLowerCase())
            .join(' | '); // Use a separator for clarity
        
        const matchesSearch = !searchQuery || searchQuery.split(' ').every(term => searchPool.includes(term));
        const matchesItem = !activeFilters.item || lot.item === activeFilters.item;
        const matchesParty = !activeFilters.party || lot.party === activeFilters.party;
        const matchesDyeing = !activeFilters.dyeingHouse || lot.dyeingHouse === activeFilters.dyeingHouse;
        
        return matchesSearch && matchesItem && matchesParty && matchesDyeing;
    });

    renderLots(filtered);
    updateFilterUI();
}

function renderLots(lots) {
    const lotList = document.getElementById('lotList');
    const emptyState = document.getElementById('emptyState');
    
    lotList.innerHTML = '';
    
    if (!lots || lots.length === 0) {
        emptyState.classList.remove('hidden');
        return;
    }
    
    emptyState.classList.add('hidden');
    
    lots.forEach(lot => {
        const card = createCard(lot);
        lotList.appendChild(card);
    });
}

function createCard(lot) {
    const div = document.createElement('div');
    div.className = 'lot-card';
    div.id = `lot-${lot.rowIndex}`;
    
    div.innerHTML = `
        <div class="card-top">
            <div class="lot-no-row">
                <span class="lot-no">#${lot.lotNo}</span>
            </div>
            <div class="badges-row">
                <span class="badge badge-party" onclick="setFilter('party', '${lot.party}')">
                    👤 ${lot.party || 'N/A'}
                </span>
                <span class="badge badge-dyeing" onclick="setFilter('dyeingHouse', '${lot.dyeingHouse}')">
                    🏭 ${lot.dyeingHouse || 'N/A'}
                </span>
            </div>
        </div>
        
        <div class="card-body">
            <div class="info-group">
                <label>Item</label>
                <span class="clickable" onclick="setFilter('item', '${lot.item}')">${lot.item || '-'}</span>
            </div>
            <div class="info-group">
                <label>Color</label>
                <span>${lot.color || '-'}</span>
            </div>
            <div class="info-group">
                <label>Roll</label>
                <span>${lot.roll || '-'}</span>
            </div>
            <div class="info-group">
                <label>Weight</label>
                <span>${lot.weight || '-'} kg</span>
            </div>
        </div>
        
        <div class="card-footer" id="actions-${lot.rowIndex}">
            <button class="btn btn-pass" onclick="updateStatus(${lot.rowIndex}, 'pass', '${lot.sheetName}')">
                ✅ PASS
            </button>
            <button class="btn btn-fail" onclick="updateStatus(${lot.rowIndex}, 'fail', '${lot.sheetName}')">
                ❌ FAIL
            </button>
        </div>
    `;
    return div;
}

function setFilter(type, value) {
    activeFilters[type] = value;
    
    // Update chip active state
    if (type === 'party') document.getElementById('partyChip').classList.toggle('active', !!value);
    if (type === 'dyeingHouse') document.getElementById('dyeingChip').classList.toggle('active', !!value);
    
    applyFilters();
}

function clearFilter(type) {
    activeFilters[type] = null;
    if (type === 'party') document.getElementById('partyChip').classList.remove('active');
    if (type === 'dyeingHouse') document.getElementById('dyeingChip').classList.remove('active');
    applyFilters();
}

function clearAllFilters() {
    activeFilters = { search: '', item: null, party: null, dyeingHouse: null };
    document.getElementById('searchInput').value = '';
    document.getElementById('partyChip').classList.remove('active');
    document.getElementById('dyeingChip').classList.remove('active');
    applyFilters();
}

function updateFilterUI() {
    const bar = document.getElementById('filterInfoBar');
    bar.innerHTML = '';
    
    let hasActive = false;
    ['item', 'party', 'dyeingHouse'].forEach(type => {
        if (activeFilters[type]) {
            hasActive = true;
            const badge = document.createElement('div');
            badge.className = 'active-filter-badge';
            const label = type === 'dyeingHouse' ? 'Dyeing' : type.charAt(0).toUpperCase() + type.slice(1);
            badge.innerHTML = `
                <span style="opacity: 0.7; font-size: 10px;">${label}:</span>
                <span>${activeFilters[type]}</span>
                <span style="font-weight: 800; cursor: pointer; margin-left: 4px;" onclick="clearFilter('${type}')">✕</span>
            `;
            bar.appendChild(badge);
        }
    });
    
    if (hasActive) {
        const clearBtn = document.createElement('div');
        clearBtn.className = 'clear-all-btn';
        clearBtn.innerText = 'CLEAR ALL';
        clearBtn.onclick = clearAllFilters;
        bar.appendChild(clearBtn);
        bar.classList.remove('hidden');
    } else {
        bar.classList.add('hidden');
    }
}

async function updateStatus(rowIndex, status, sheetName) {
    const actionContainer = document.getElementById(`actions-${rowIndex}`);
    const card = document.getElementById(`lot-${rowIndex}`);
    
    actionContainer.style.opacity = '0.3';
    actionContainer.style.pointerEvents = 'none';
    
    try {
        const updateUrl = `${API_URL}?action=update&rowIndex=${rowIndex}&status=${status}&sheet=${encodeURIComponent(sheetName)}`;
        const response = await fetch(updateUrl);
        const result = await response.json();
        
        if (result.success) {
            showToast(`Marked as ${status.toUpperCase()}`);
            card.style.transform = 'scale(0.8)';
            card.style.opacity = '0';
            setTimeout(() => {
                allLots = allLots.filter(l => !(l.rowIndex === rowIndex && l.sheetName === sheetName));
                applyFilters();
            }, 300);
        } else {
            throw new Error(result.error);
        }
    } catch (err) {
        handleError(err.message);
        actionContainer.style.opacity = '1';
        actionContainer.style.pointerEvents = 'auto';
    }
}

function showLoader(show) {
    document.getElementById('loader').classList.toggle('hidden', !show);
}

function showToast(message) {
    const toast = document.getElementById('toast');
    toast.innerText = message;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3000);
}

function handleError(error) {
    console.error(error);
    showToast('Error: ' + error);
}
