// Function to dynamically update the member table rows
async function updateMemberListTable() { // NOW ASYNC
    const tbody = document.querySelector('#memberTable tbody');
    if (!tbody) return;

    // 1. Fetch data from Firestore
    const members = await fetchMembers();
    
    // 2. Map and inject HTML (similar to previous logic)
    tbody.innerHTML = members.map(member => {
        const schemeName = getSchemeName(member.schemeId);
        const statusText = member.hasPrized ? 'Prized' : 'Active';
        const statusClass = member.hasPrized ? 'status-prized' : 'status-active';

        return `
            <tr id="row-${member.firestoreId}">
                <td>${member.firestoreId.substring(0, 6)}...</td> <td>${member.name}</td>
                <td>${schemeName}</td>
                <td><span class="${statusClass}">${statusText}</span></td>
                <td>
                    <button class="btn-small btn-edit" data-id="${member.firestoreId}">Edit</button>
                    <button class="btn-small btn-delete" data-id="${member.firestoreId}">Delete</button>
                </td>
            </tr>
        `;
    }).join('');
}


// Submission handler for the Add New Member form
async function handleAddMemberSubmit(event) { // NOW ASYNC
    event.preventDefault();

    const form = event.target;
    const formData = new FormData(form);
    const data = Object.fromEntries(formData.entries());

    if (!data.schemeId) {
        alert("Please select a valid scheme.");
        return;
    }

    // Await the asynchronous database operation
    const success = await addMember(data);
    
    if (success) {
        hideModal();
        await updateMemberListTable(); // Reload table after successful save
        alert(`Success! Member ${data.name} has been added to the cloud database.`);
    } else {
        alert("Failed to add member. Check console for details.");
    }
}

// Event delegation handler for Edit/Delete buttons
async function handleMemberTableAction(event) { // NOW ASYNC
    const target = event.target;
    if (target.classList.contains('btn-delete')) {
        const firestoreId = target.dataset.id;
        if (confirm(`Are you sure you want to delete member ${firestoreId.substring(0, 6)}...? This action cannot be undone.`)) {
            const success = await deleteMember(firestoreId);
            if (success) {
                await updateMemberListTable();
            }
        }
    } 
}

// Initialization on DOM Load must now fetch schemes first
document.addEventListener('DOMContentLoaded', async () => { // NOW ASYNC
    // Basic Security Check (remains synchronous)
    if (localStorage.getItem('userRole') !== 'admin') {
        alert('Access denied. Please log in as Admin.');
        window.location.href = 'index.html';
        return;
    }
    
    // FETCH SCHEMES BEFORE INITIALIZING VIEWS
    await fetchSchemes(); 
    
    // Bind navigation links and module card clicks
    const navLinks = document.querySelectorAll('.nav-menu a');
    const moduleCards = document.querySelectorAll('.module-card');

    function setActiveLink(moduleName) {
        navLinks.forEach(l => {
            if (l.dataset.module === moduleName) l.classList.add('active');
            else l.classList.remove('active');
        });
    }

    function handleNavigation(e) {
        e.preventDefault();
        const moduleName = this.dataset.module;
        setActiveLink(moduleName);
        if (moduleName === 'dashboard') renderDashboardSummary();
        else renderModule(moduleName);
    }

    navLinks.forEach(link => link.addEventListener('click', handleNavigation));

    moduleCards.forEach(card => {
        card.addEventListener('click', () => {
            const moduleName = card.dataset.module;
            // mirror nav selection
            setActiveLink(moduleName);
            if (moduleName === 'dashboard') renderDashboardSummary();
            else renderModule(moduleName);
        });
        card.addEventListener('keydown', (ev) => {
            if (ev.key === 'Enter' || ev.key === ' ') {
                ev.preventDefault();
                card.click();
            }
        });
        // Hover-to-open behavior for Dashboard card (optional):
        if (card.dataset.module === 'dashboard') {
            let hoverTimer = null;
            const HOVER_DELAY = 600; // ms before auto-opening dashboard
            card.addEventListener('mouseenter', () => {
                // start timer to auto-open dashboard
                hoverTimer = setTimeout(() => {
                    setActiveLink('dashboard');
                    renderDashboardLists();
                }, HOVER_DELAY);
            });
            card.addEventListener('mouseleave', () => {
                if (hoverTimer) { clearTimeout(hoverTimer); hoverTimer = null; }
            });
        }
    });

    // By default show the Dashboard summary view
    renderDashboardSummary();

    // Animate module grid when overview is visible
    const moduleGrid = document.getElementById('moduleGrid');
    if (moduleGrid) {
        // Ensure animation can run after first paint
        setTimeout(() => moduleGrid.classList.add('animate'), 140);
    }
    // Logout handling
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            // Clear session indicators and redirect to login
            localStorage.removeItem('userRole');
            // Optionally sign out from Firebase Auth if used
            try { if (firebase && firebase.auth) firebase.auth().signOut(); } catch (e) {}
            window.location.href = 'index.html';
        });
    }

    // Delegate clicks inside dynamicContent to handle Add buttons reliably
    const dyn = document.getElementById('dynamicContent');
    if (dyn) {
        dyn.addEventListener('click', (e) => {
            const t = e.target;
            if (!t) return;
            if (t.id === 'btnAddMember') {
                openMemberModal();
            } else if (t.id === 'btnAddList' || t.id === 'gotoAddList') {
                openListModal();
            }
        });
    }
    // Delegate clicks inside document for modal generate code button
    document.addEventListener('click', (e) => {
        const t = e.target;
        if (!t) return;
        if (t.id === 'genCodeBtn') {
            const input = document.querySelector('#appModal input[name="code"]');
            if (input) input.value = generateShortCode();
        }
    });
});

/* ---------- Render Helpers ---------- */
const dynamicContent = document.getElementById('dynamicContent');
const moduleContent = document.getElementById('moduleContent');

function renderDashboard() {
    // Show the modules overview and hide module content
    const overview = document.getElementById('modulesOverview');
    if (overview) overview.style.display = '';
    if (moduleContent) {
        moduleContent.style.display = 'none';
        moduleContent.setAttribute('aria-hidden', 'true');
    }
}

function renderModule(moduleName) {
    const overview = document.getElementById('modulesOverview');
    if (overview) overview.style.display = 'none';
    if (moduleContent) {
        moduleContent.style.display = '';
        moduleContent.setAttribute('aria-hidden', 'false');
        moduleContent.innerHTML = `<h3 style="margin-top:0">${humanTitle(moduleName)}</h3><p class="muted">Loading ${humanTitle(moduleName)}...</p>`;
    }

    // Basic switch to populate the module area. Replace with real renderers.
    switch(moduleName) {
        case 'members':
            moduleContent.innerHTML = `
                <div class="card">
                    <div style="display:flex;justify-content:space-between;align-items:center;">
                        <h3 style="margin:0">Members</h3>
                        <div>
                            <button id="btnAddMember" class="btn-primary">Add Member</button>
                        </div>
                    </div>
                    <p class="muted">Manage members here.</p>
                    <div id="membersContainer"></div>
                </div>
            `;
            // Render list and bind add button
            setTimeout(() => { renderMembers(); }, 40);
            break;
        case 'auction':
            renderCollectionModule('auctions','Auction & Collection', [
                { name: 'title', label: 'Title' },
                { name: 'date', label: 'Date' },
                { name: 'notes', label: 'Notes' }
            ]);
            break;
        case 'pending':
            renderCollectionModule('pending_dues','Pending Dues & Interest', [
                { name: 'memberId', label: 'Member ID' },
                { name: 'amount', label: 'Amount' },
                { name: 'dueDate', label: 'Due Date' }
            ]);
            break;
        case 'reports':
            renderCollectionModule('reports','Reports & Notifications', [
                { name: 'title', label: 'Title' },
                { name: 'type', label: 'Type' },
                { name: 'params', label: 'Parameters' }
            ]);
            break;
        default:
            moduleContent.innerHTML = `<div class="card"><h3>Dashboard</h3><p class="muted">Summary cards and charts go here.</p></div>`;
    }
    // animate the module content panel
    animateContent();
}

function humanTitle(key) {
    if (!key) return '';
    return key.split(/[-_ ]+/).map(s => s.charAt(0).toUpperCase() + s.slice(1)).join(' ');
}

/* ---------- Members UI & Modal Logic ---------- */
function showModal(title, bodyHtml, onSave) {
    const overlay = document.getElementById('appModal');
    const modalTitle = document.getElementById('modalTitle');
    const modalBody = document.getElementById('modalBody');
    const modalFooter = document.getElementById('modalFooter');
    modalTitle.textContent = title;
    modalBody.innerHTML = bodyHtml;
    modalFooter.innerHTML = '';

    // Save button
    const saveBtn = document.createElement('button');
    saveBtn.className = 'btn-primary';
    saveBtn.textContent = 'Save';
    saveBtn.addEventListener('click', async () => {
        try {
            await onSave();
            hideModal();
        } catch (err) {
            console.error(err);
            alert('Save failed. See console for details.');
        }
    });

    const cancelBtn = document.createElement('button');
    cancelBtn.className = 'btn-secondary';
    cancelBtn.textContent = 'Cancel';
    cancelBtn.addEventListener('click', hideModal);

    modalFooter.appendChild(cancelBtn);
    modalFooter.appendChild(saveBtn);

    overlay.classList.add('visible');
}

function hideModal() {
    const overlay = document.getElementById('appModal');
    overlay.classList.remove('visible');
}

document.getElementById('modalCloseBtn').addEventListener('click', hideModal);

async function renderMembers() {
    const container = document.getElementById('membersContainer');
    if (!container) return;

    // Add a simple table container
    container.innerHTML = `
        <div id="membersTableWrapper" style="margin-top:12px;">
            <table id="memberTable">
                <thead>
                    <tr><th>ID</th><th>Name</th><th>Scheme</th><th>Status</th><th>Actions</th></tr>
                </thead>
                <tbody></tbody>
            </table>
        </div>
    `;

    // Bind add button
    const btnAdd = document.getElementById('btnAddMember');
    if (btnAdd) btnAdd.addEventListener('click', () => openMemberModal());

    // Load and populate
    await updateMemberListTable();

    // delegate actions
    const tbody = container.querySelector('#memberTable tbody');
    tbody.addEventListener('click', async (e) => {
        const target = e.target;
        if (target.classList.contains('btn-edit')) {
            const id = target.dataset.id;
            openMemberModal(id);
        } else if (target.classList.contains('btn-delete')) {
            const id = target.dataset.id;
            if (confirm('Delete member? This cannot be undone.')) {
                const ok = await deleteMember(id);
                if (ok) await updateMemberListTable();
            }
        }
    });
}

function openMemberModal(memberId) {
    if (memberId) {
        // Edit existing member
        showModal('Edit Member', '<p>Loading...</p>', async () => {});
        // load member data
        getMemberById(memberId).then(member => {
            if (!member) { alert('Member not found'); hideModal(); return; }
            const formHtml = `
                <form id="memberForm">
                    <div class="form-row"><label>Name</label><input name="name" value="${escapeHtml(member.name||'')}" required></div>
                    <div class="form-row"><label>Phone</label><input name="phone" value="${escapeHtml(member.phone||'')}"></div>
                    <div class="form-row"><label>Scheme ID</label><input name="schemeId" value="${escapeHtml(member.schemeId||'')}"></div>
                    <div class="form-row"><label>Has Prized</label><select name="hasPrized"><option value="false">No</option><option value="true">Yes</option></select></div>
                </form>
            `;
            showModal('Edit Member', formHtml, async () => {
                const form = document.getElementById('memberForm');
                const data = Object.fromEntries(new FormData(form).entries());
                // convert booleans
                data.hasPrized = data.hasPrized === 'true';
                const ok = await updateMember(memberId, data);
                if (ok) await updateMemberListTable();
            });
            // set current value for select
            const sel = document.querySelector('#appModal select[name="hasPrized"]');
            if (sel) sel.value = member.hasPrized ? 'true' : 'false';
        }).catch(err => { console.error(err); hideModal(); });

    } else {
        // Add new member
        const formHtml = `
            <form id="memberForm">
                <div class="form-row"><label>Name</label><input name="name" required></div>
                <div class="form-row"><label>Phone</label><input name="phone"></div>
                <div class="form-row"><label>Scheme ID</label><input name="schemeId"></div>
                <div class="form-row"><label>Has Prized</label><select name="hasPrized"><option value="false">No</option><option value="true">Yes</option></select></div>
            </form>
        `;
        showModal('Add Member', formHtml, async () => {
            const form = document.getElementById('memberForm');
            const data = Object.fromEntries(new FormData(form).entries());
            data.hasPrized = data.hasPrized === 'true';
            const ok = await addMember(data);
            if (ok) await updateMemberListTable();
        });
    }
}

function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, s => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":"&#39;"})[s]);
}

/* ---------- Dashboard: Add List UI ---------- */
async function renderDashboardLists() {
    // Ensure the overview is hidden and show moduleContent as dashboard
    const overview = document.getElementById('modulesOverview');
    if (overview) overview.style.display = 'none';
    if (moduleContent) {
        moduleContent.style.display = '';
        moduleContent.setAttribute('aria-hidden', 'false');
        moduleContent.innerHTML = `
            <div class="card">
                <div style="display:flex;justify-content:space-between;align-items:center;">
                    <h3 style="margin:0">Add List</h3>
                    <button id="btnAddList" class="btn-primary">Add List</button>
                </div>
                <p class="muted">Create new lists and manage existing ones. Previous lists appear below.</p>
                <div id="listsContainer" style="margin-top:12px;"></div>
            </div>
        `;
    }

    // Render lists and bind add
    setTimeout(async () => {
        await renderLists();
        const btn = document.getElementById('btnAddList');
        if (btn) btn.addEventListener('click', () => openListModal());
    }, 30);
    // animate the module content panel
    animateContent();
}

function animateContent() {
    if (!moduleContent) return;
    moduleContent.classList.remove('content-enter');
    // Force reflow so animation can restart
    void moduleContent.offsetWidth;
    moduleContent.classList.add('content-enter');
    // Remove class after animation completes (match CSS duration)
    setTimeout(() => moduleContent.classList.remove('content-enter'), 420);
}

async function renderLists() {
    const container = document.getElementById('listsContainer');
    if (!container) return;
    container.innerHTML = `
        <table id="listsTable">
            <thead><tr><th>ID</th><th>Title</th><th>Description</th><th>Created</th><th>Actions</th></tr></thead>
            <tbody></tbody>
        </table>
    `;

    const tbody = container.querySelector('tbody');
    const lists = await fetchLists();
    tbody.innerHTML = lists.map(l => `
        <tr id="list-${l.firestoreId}">
            <td>${l.firestoreId.substring(0,6)}...</td>
            <td>${escapeHtml(l.title||'—')}</td>
            <td>${escapeHtml(l.description||'')}</td>
            <td>${l.createdAt ? new Date(l.createdAt.seconds ? l.createdAt.seconds*1000 : l.createdAt).toLocaleString() : ''}</td>
            <td>
                <button class="btn-small btn-view" data-id="${l.firestoreId}">View</button>
                <button class="btn-small btn-edit" data-id="${l.firestoreId}">Edit</button>
                <button class="btn-small btn-delete" data-id="${l.firestoreId}">Delete</button>
            </td>
        </tr>
    `).join('');

    // Actions delegation
    tbody.addEventListener('click', async (e) => {
        const t = e.target;
        if (t.classList.contains('btn-edit')) {
            openListModal(t.dataset.id);
        } else if (t.classList.contains('btn-delete')) {
            if (confirm('Delete list? This cannot be undone.')) {
                const ok = await deleteList(t.dataset.id);
                if (ok) await renderLists();
            }
        } else if (t.classList.contains('btn-view')) {
            viewListDetails(t.dataset.id);
        }
    });
}

/* ---------- Dashboard Summary (general operations) ---------- */
async function renderDashboardSummary() {
    const overview = document.getElementById('modulesOverview');
    if (overview) overview.style.display = '';
    if (!moduleContent) return;
    // hide moduleContent while showing overview
    moduleContent.style.display = 'none';
    moduleContent.setAttribute('aria-hidden','true');

    // Fetch counts (best-effort, ignore errors)
    let members = [], lists = [], auctions = [], pending = [], reports = [];
    try { members = await fetchMembers(); } catch(e){console.warn(e)}
    try { lists = await fetchLists(); } catch(e){console.warn(e)}
    try { auctions = await fetchCollection('auctions'); } catch(e){console.warn(e)}
    try { pending = await fetchCollection('pending_dues'); } catch(e){console.warn(e)}
    try { reports = await fetchCollection('reports'); } catch(e){console.warn(e)}

    // Build summary cards inside the overview area
    const grid = document.getElementById('moduleGrid');
    if (!grid) return;

    // Add a small dashboard panel section below the module-grid
    let dashPanel = document.getElementById('dashboardPanel');
    if (!dashPanel) {
        dashPanel = document.createElement('div');
        dashPanel.id = 'dashboardPanel';
        dashPanel.className = 'card';
        dashPanel.style.marginTop = '18px';
        document.getElementById('dynamicContent').appendChild(dashPanel);
    }

    dashPanel.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;">
            <h3 style="margin:0">Admin Dashboard</h3>
            <div>
                <button id="gotoAddList" class="btn-primary">Add List</button>
                <button id="refreshDashboard" class="btn-secondary">Refresh</button>
            </div>
        </div>
        <p class="muted">Quick overview and actions</p>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;margin-top:12px;">
            <div class="card"><strong>Members</strong><div style="font-size:1.4rem;margin-top:8px">${members.length}</div></div>
            <div class="card"><strong>Lists</strong><div style="font-size:1.4rem;margin-top:8px">${lists.length}</div></div>
            <div class="card"><strong>Auctions</strong><div style="font-size:1.4rem;margin-top:8px">${auctions.length}</div></div>
            <div class="card"><strong>Pending Dues</strong><div style="font-size:1.4rem;margin-top:8px">${pending.length}</div></div>
            <div class="card"><strong>Reports</strong><div style="font-size:1.4rem;margin-top:8px">${reports.length}</div></div>
        </div>
        <div style="margin-top:16px"><h4>Recent Lists</h4><div id="recentLists"></div></div>
    `;

    // Bind buttons
    const btnAdd = document.getElementById('gotoAddList');
    if (btnAdd) btnAdd.addEventListener('click', () => renderDashboardLists());
    const btnRef = document.getElementById('refreshDashboard');
    if (btnRef) btnRef.addEventListener('click', () => renderDashboardSummary());

    // Render recent lists inside recentLists
    const recent = document.getElementById('recentLists');
    if (recent) {
        recent.innerHTML = `<table style="width:100%"><thead><tr><th>Title</th><th>Created</th><th>Actions</th></tr></thead><tbody>${lists.slice(0,6).map(l=>`<tr><td>${escapeHtml(l.title||'')}</td><td>${l.createdAt? (l.createdAt.seconds? new Date(l.createdAt.seconds*1000).toLocaleString() : new Date(l.createdAt).toLocaleString()) : ''}</td><td><button class="btn-small btn-view" data-id="${l.firestoreId}">View</button><button class="btn-small btn-edit" data-id="${l.firestoreId}">Edit</button></td></tr>`).join('')}</tbody></table>`;

        recent.querySelector('tbody').addEventListener('click', (e)=>{
            const t = e.target;
            if (t.classList.contains('btn-view')) viewListDetails(t.dataset.id);
            if (t.classList.contains('btn-edit')) openListModal(t.dataset.id);
        });
    }

    // Ensure moduleGrid animate class is present
    if (grid) { grid.classList.add('animate'); }
}

function openListModal(listId) {
    if (listId) {
        showModal('Edit List', '<p>Loading...</p>', async () => {});
        getListById(listId).then(list => {
            if (!list) { alert('List not found'); hideModal(); return; }
            const html = `
                <form id="listForm">
                    <div style="display:flex;align-items:center;gap:12px;">
                        <div style="flex:1">
                            <div class="form-row"><label>Title</label><input name="title" value="${escapeHtml(list.title||'')}" required></div>
                            <div class="form-row"><label>Description</label><textarea name="description">${escapeHtml(list.description||'')}</textarea></div>
                        </div>
                        <div style="min-width:160px;">
                            <div class="form-row"><label>Code</label><div style="display:flex;gap:8px;align-items:center;"><input name="code" value="${escapeHtml(list.code||'')}" readonly><button type="button" id="genCodeBtn" class="btn-small">Generate</button></div></div>
                            <div style="margin-top:8px"><span class="muted">Use code to identify list in member records.</span></div>
                        </div>
                    </div>
                </form>
            `;
            showModal('Edit List', html, async () => {
                const form = document.getElementById('listForm');
                const data = Object.fromEntries(new FormData(form).entries());
                const ok = await updateList(listId, data);
                if (ok) await renderLists();
            });
        }).catch(err => { console.error(err); hideModal(); });
    } else {
        const html = `
            <form id="listForm">
                <div style="display:flex;align-items:center;gap:12px;">
                    <div style="flex:1">
                        <div class="form-row"><label>Title</label><input name="title" required></div>
                        <div class="form-row"><label>Description</label><textarea name="description"></textarea></div>
                    </div>
                    <div style="min-width:160px;">
                        <div class="form-row"><label>Code</label><div style="display:flex;gap:8px;align-items:center;"><input name="code" readonly><button type="button" id="genCodeBtn" class="btn-small">Generate</button></div></div>
                        <div style="margin-top:8px"><span class="muted">Optional short code for this list.</span></div>
                    </div>
                </div>
            </form>
        `;
        showModal('Add List', html, async () => {
            const form = document.getElementById('listForm');
            const data = Object.fromEntries(new FormData(form).entries());
            data.createdAt = new Date();
            const ok = await addList(data);
            if (ok) await renderLists();
        });
        // after showing modal bind generate button
        setTimeout(() => {
            const gen = document.getElementById('genCodeBtn');
            if (gen) gen.addEventListener('click', () => {
                const input = document.querySelector('#appModal input[name="code"]');
                if (input) input.value = generateShortCode();
            });
        }, 40);
    }
}

async function viewListDetails(listId) {
    const list = await getListById(listId);
    if (!list) { alert('List not found'); return; }

    // Fetch members with schemeId === listId
    const members = (await fetchMembers()).filter(m => (m.schemeId||'') === listId);
    const membersHtml = members.length ? `
        <table style="width:100%;border-collapse:collapse;margin-top:8px;"><thead><tr><th>ID</th><th>Name</th><th>Phone</th><th>Status</th></tr></thead>
        <tbody>${members.map(m => `<tr><td>${m.firestoreId.substring(0,6)}...</td><td>${escapeHtml(m.name)}</td><td>${escapeHtml(m.phone||'')}</td><td>${m.hasPrized? 'Prized':'Active'}</td></tr>`).join('')}</tbody></table>
    ` : '<p class="muted">No members assigned to this list.</p>';

    const html = `
        <div><strong>Title:</strong> ${escapeHtml(list.title||'—')}</div>
        <div style="margin-top:8px;"><strong>Description:</strong><div>${escapeHtml(list.description||'')}</div></div>
        <div style="margin-top:12px"><h4>Members in this list</h4>${membersHtml}</div>
    `;
    showModal('List Details', html, async () => { hideModal(); });
}

/* ---------- Generic collection renderer ---------- */
function ensureDb() {
    if (!window.db) {
        alert('Firestore is not initialized. Please configure firebase.js');
        throw new Error('Firestore not initialized');
    }
    return window.db;
}

async function fetchCollection(collection) {
    try {
        const dbRef = ensureDb();
        const snap = await dbRef.collection(collection).orderBy('createdAt','desc').get();
        const list = [];
        snap.forEach(doc => list.push(Object.assign({ firestoreId: doc.id }, doc.data())));
        return list;
    } catch (err) { console.error(err); return []; }
}

async function addDocument(collection, data) {
    try { const dbRef = ensureDb(); data.createdAt = data.createdAt || new Date(); await dbRef.collection(collection).add(data); return true; } catch (err) { console.error(err); return false; }
}

async function updateDocument(collection, id, data) {
    try { const dbRef = ensureDb(); await dbRef.collection(collection).doc(id).update(data); return true; } catch (err) { console.error(err); return false; }
}

async function deleteDocument(collection, id) {
    try { const dbRef = ensureDb(); await dbRef.collection(collection).doc(id).delete(); return true; } catch (err) { console.error(err); return false; }
}

async function getDocumentById(collection, id) {
    try { const dbRef = ensureDb(); const doc = await dbRef.collection(collection).doc(id).get(); if (!doc.exists) return null; return Object.assign({ firestoreId: doc.id }, doc.data()); } catch (err) { console.error(err); return null; }
}

function generateShortCode() {
    // 6-char alphanumeric code
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let out = '';
    for (let i=0;i<6;i++) out += chars.charAt(Math.floor(Math.random()*chars.length));
    return out;
}

function renderCollectionModule(collection, title, fields) {
    const overview = document.getElementById('modulesOverview');
    if (overview) overview.style.display = 'none';
    if (!moduleContent) return;
    moduleContent.style.display = '';
    moduleContent.setAttribute('aria-hidden','false');
    moduleContent.innerHTML = `
        <div class="card">
            <div style="display:flex;justify-content:space-between;align-items:center;">
                <h3 style="margin:0">${escapeHtml(title)}</h3>
                <button id="btnAdd_${collection}" class="btn-primary">Add ${escapeHtml(title)}</button>
            </div>
            <p class="muted">Manage ${escapeHtml(title)} entries.</p>
            <div id="container_${collection}" style="margin-top:12px"></div>
        </div>
    `;
    animateContent();
    setTimeout(async ()=>{
        const btn = document.getElementById(`btnAdd_${collection}`);
        if (btn) btn.addEventListener('click', ()=> openCollectionModal(collection, title, fields));
        await renderCollectionTable(collection, fields);
    },40);
}

async function renderCollectionTable(collection, fields) {
    const container = document.getElementById(`container_${collection}`);
    if (!container) return;
    container.innerHTML = `<table id="table_${collection}"><thead><tr>${['ID',...fields.map(f=>f.label),'Created','Actions'].map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody></tbody></table>`;
    const tbody = container.querySelector('tbody');
    const items = await fetchCollection(collection);
    tbody.innerHTML = items.map(it=>{
        const cols = fields.map(f=>`<td>${escapeHtml(it[f.name]||'')}</td>`).join('');
        const created = it.createdAt ? new Date(it.createdAt.seconds ? it.createdAt.seconds*1000 : it.createdAt).toLocaleString() : '';
        return `<tr id="row_${collection}_${it.firestoreId}"><td>${it.firestoreId.substring(0,6)}...</td>${cols}<td>${created}</td><td><button class="btn-small btn-view" data-id="${it.firestoreId}">View</button><button class="btn-small btn-edit" data-id="${it.firestoreId}">Edit</button><button class="btn-small btn-delete" data-id="${it.firestoreId}">Delete</button></td></tr>`;
    }).join('');

    tbody.addEventListener('click', async (e)=>{
        const t = e.target;
        if (t.classList.contains('btn-edit')) openCollectionModal(collection, null, fields, t.dataset.id);
        else if (t.classList.contains('btn-delete')) { if (confirm('Delete entry?')) { const ok = await deleteDocument(collection, t.dataset.id); if (ok) await renderCollectionTable(collection, fields); } }
        else if (t.classList.contains('btn-view')) openCollectionView(collection, fields, t.dataset.id);
    });
}

function openCollectionModal(collection, title, fields, id) {
    if (id) {
        showModal('Edit', '<p>Loading...</p>', async ()=>{});
        getDocumentById(collection, id).then(doc => {
            if (!doc) { alert('Not found'); hideModal(); return; }
            const form = `<form id="colForm">${fields.map(f=>`<div class="form-row"><label>${escapeHtml(f.label)}</label><input name="${escapeHtml(f.name)}" value="${escapeHtml(doc[f.name]||'')}"></div>`).join('')}</form>`;
            showModal('Edit', form, async ()=>{ const formEl = document.getElementById('colForm'); const data = Object.fromEntries(new FormData(formEl).entries()); const ok = await updateDocument(collection, id, data); if (ok) await renderCollectionTable(collection, fields); });
        }).catch(err=>{console.error(err); hideModal();});
    } else {
        const form = `<form id="colForm">${fields.map(f=>`<div class="form-row"><label>${escapeHtml(f.label)}</label><input name="${escapeHtml(f.name)}"></div>`).join('')}</form>`;
        showModal('Add', form, async ()=>{ const formEl=document.getElementById('colForm'); const data=Object.fromEntries(new FormData(formEl).entries()); const ok = await addDocument(collection, data); if (ok) await renderCollectionTable(collection, fields); });
    }
}

async function openCollectionView(collection, fields, id) {
    const doc = await getDocumentById(collection, id);
    if (!doc) { alert('Not found'); return; }
    const html = `<div>${fields.map(f=>`<div><strong>${escapeHtml(f.label)}:</strong> ${escapeHtml(doc[f.name]||'')}</div>`).join('')}</div>`;
    showModal('View', html, async ()=>{ hideModal(); });
}
