/**
 * Notes Module - Notlar yönetimi
 */
const Notes = {
    selectedFilters: new Set(), // Çoklu kategori seçimi
    currentSubFilter: null, // Alt kategori filtresi (sadece tek kategori seçiliyken aktif olabilir)
    showArchived: false,

    // Varsayılan kategoriler (hiyerarşik yapı)
    defaultCategories: [
        { name: 'Genel', subcategories: [] },
        { name: 'İş', subcategories: ['JSON', 'Backend', 'Frontend', 'Toplantı'] },
        { name: 'Kişisel', subcategories: [] },
        { name: 'Öğrenme', subcategories: ['Python', 'JavaScript', 'Matematik'] },
        { name: 'Proje', subcategories: [] },
        { name: 'Diğer', subcategories: [] }
    ],

    // Kategorileri al
    getCategories() {
        const saved = Storage.load('productivity-note-categories', null);
        if (!saved) return this.defaultCategories;

        // Eski format kontrolü (düz string dizisi)
        if (Array.isArray(saved) && saved.length > 0 && typeof saved[0] === 'string') {
            // Eski formatı yeni formata dönüştür
            const migrated = saved.map(cat => ({ name: cat, subcategories: [] }));
            this.saveCategories(migrated);
            return migrated;
        }

        return saved;
    },

    // Kategorileri kaydet
    saveCategories(categories) {
        Storage.save('productivity-note-categories', categories);
    },

    // Kategori isimlerini al (geriye uyumluluk için)
    getCategoryNames() {
        return this.getCategories().map(c => c.name);
    },

    // Belirli bir kategorinin alt kategorilerini al
    getSubcategories(categoryName) {
        const category = this.getCategories().find(c => c.name === categoryName);
        return category ? category.subcategories : [];
    },

    get categories() {
        return this.getCategories();
    },

    // Notlar sayfasını render et
    render() {
        const notes = this.getFilteredNotes();
        const categories = this.getCategories();

        return `
            <div class="notes-container">
                <div class="notes-header">
                    <h1 class="notes-title">${this.showArchived ? '📦 Arşiv' : '📝 Notlar'}</h1>
                    <div class="notes-actions">
                        <button class="btn ${this.showArchived ? 'btn-primary' : 'btn-secondary'}" id="toggle-archive-btn">
                            ${this.showArchived ? '📝 Aktif Notlar' : '📦 Arşiv'}
                        </button>
                        <button class="btn btn-secondary" id="manage-categories-btn">
                            📁 Kategoriler
                        </button>
                        ${!this.showArchived ? `
                            <button class="btn btn-primary" id="add-note-btn">
                                ➕ Yeni Not
                            </button>
                        ` : ''}
                    </div>
                </div>
                
                <div class="notes-filters">
                    <button class="filter-btn ${this.selectedFilters.size === 0 ? 'active' : ''}" data-filter="all">
                        Tümü
                    </button>
                     ${categories.map(cat => {
            const isSelected = this.selectedFilters.has(cat.name);
            const isOnlyOne = this.selectedFilters.size === 1 && isSelected;

            return `
                        <div class="filter-dropdown ${isOnlyOne ? 'active' : ''}">
                            <button class="filter-btn ${isSelected ? 'active' : ''} ${cat.subcategories.length > 0 ? 'has-children' : ''}" 
                                    data-filter="${cat.name}">
                                ${cat.name}
                                ${isSelected ? '<span style="margin-left:4px">✓</span>' : ''}
                                ${cat.subcategories.length > 0 ? '<span class="dropdown-arrow">▼</span>' : ''}
                            </button>
                            ${cat.subcategories.length > 0 ? `
                                <div class="subcategory-menu">
                                    <button class="subcategory-item ${this.selectedFilters.has(cat.name) ? 'active' : ''}" 
                                            data-filter="${cat.name}">
                                        Tümü (${cat.name})
                                        ${this.selectedFilters.has(cat.name) ? '<span style="margin-left:auto">✓</span>' : ''}
                                    </button>
                                    ${cat.subcategories.map(sub => {
                const subFilter = `${cat.name}:${sub}`;
                const isSubSelected = this.selectedFilters.has(subFilter);
                return `
                                        <button class="subcategory-item ${isSubSelected ? 'active' : ''}" 
                                                data-filter="${subFilter}">
                                            ${sub}
                                            ${isSubSelected ? '<span style="margin-left:auto">✓</span>' : ''}
                                        </button>
                                    `}).join('')}
                                </div>
                            ` : ''}
                        </div>
                    `}).join('')}
                </div>
                
                ${this.selectedFilters.size > 0 ? `
                    <div class="filter-breadcrumb">
                        <span class="breadcrumb-item" data-filter="all">Tümü</span>
                        <span class="breadcrumb-separator">›</span>
                        <span class="breadcrumb-item current">
                            ${this.selectedFilters.size > 5 ?
                    Array.from(this.selectedFilters).slice(0, 5).join(', ') + '...' :
                    Array.from(this.selectedFilters).join(', ')}
                        </span>
                        ${this.currentSubFilter && this.selectedFilters.size === 1 ? `
                            <span class="breadcrumb-separator">›</span>
                            <span class="breadcrumb-item current">${this.currentSubFilter}</span>
                        ` : ''}
                    </div>
                ` : ''}
                
                <div class="notes-grid" id="notes-grid">
                    ${notes.length > 0 ? notes.map(note => this.renderNoteCard(note)).join('') : `
                        <div class="empty-state" style="grid-column: 1 / -1;">
                            <div class="empty-state-icon">${this.showArchived ? '📦' : '📝'}</div>
                            <div class="empty-state-text">
                                ${this.showArchived ? 'Arşivde not yok' : 'Henüz not eklenmemiş'}
                            </div>
                            ${!this.showArchived ? `
                                <button class="btn btn-primary" id="add-first-note">
                                    ➕ İlk Notunuzu Ekleyin
                                </button>
                            ` : ''}
                        </div>
                    `}
                </div>
            </div>
        `;
    },

    // Filtrelenmiş notları al
    getFilteredNotes() {
        let notes = Storage.getNotes();

        // Süresi dolmuş notları kontrol et
        this.checkExpiredNotes(notes);

        // Arşiv veya aktif notları filtrele
        if (this.showArchived) {
            // Arşivde: süresi dolmuş veya tamamlanmış notlar
            notes = notes.filter(n => n.isExpired);
        } else {
            // Aktif: süresi dolmamış notlar
            notes = notes.filter(n => !n.isExpired);
        }

        // Kategori filtresi
        if (this.selectedFilters.size > 0) {
            notes = notes.filter(n => {
                const noteCategories = n.categories ||
                    (n.category ? [n.category + (n.subcategory ? ':' + n.subcategory : '')] : ['Genel']);
                return noteCategories.some(noteCat => {
                    return Array.from(this.selectedFilters).some(filter =>
                        noteCat === filter || (noteCat && noteCat.startsWith(filter + ':'))
                    );
                });
            });

            // (Alt kategori filtresi integrated into main filter)
        }

        // Tarihe göre sırala (en yeni en üstte)
        return notes.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    },

    // Süresi dolmuş notları kontrol et
    checkExpiredNotes(notes) {
        const now = new Date();
        notes.forEach(note => {
            if (note.expiresAt && !note.isExpired && !note.isUnlimited) {
                const expiryDate = new Date(note.expiresAt);
                if (now > expiryDate && !note.expiredNotified) {
                    // Kullanıcıya bildirim göster
                    this.showExpiryNotification(note);
                }
            }
        });
    },

    // Süre doldu bildirimi
    showExpiryNotification(note) {
        if (confirm(`"${note.title}" notunun süresi doldu. Kapatmak ister misiniz?`)) {
            Storage.updateNote(note.id, { isExpired: true, expiredNotified: true });
        } else {
            Storage.updateNote(note.id, { expiredNotified: true });
        }
    },

    // Not kartı render et
    renderNoteCard(note) {
        const isExpired = note.isExpired;
        const expiryText = note.isUnlimited ? 'Sınırsız' :
            (note.expiresAt ? this.formatDate(note.expiresAt) : 'Süre yok');

        // Kategorileri göster (yeni format veya eski format)
        const categories = note.categories || (note.category ? [note.category + (note.subcategory ? ':' + note.subcategory : '')] : ['Genel']);
        const categoryTags = categories.map(cat => {
            const displayName = cat.includes(':') ? cat.replace(':', ' › ') : cat;
            return `<span class="note-category-tag">${displayName}</span>`;
        }).join('');

        return `
            <div class="note-card ${isExpired ? 'expired archived' : ''}" data-id="${note.id}">
                ${isExpired ? '<span class="archived-badge">📦 Arşivde</span>' : ''}
                <div class="note-categories">${categoryTags}</div>
                <h3 class="note-title">${this.escapeHtml(note.title)}</h3>
                <p class="note-content">${this.escapeHtml(note.content || '')}</p>
                
                ${note.checkItems && note.checkItems.length > 0 ? `
                    <div class="note-checklist">
                        ${note.checkItems.slice(0, 3).map((item, i) => `
                            <div class="note-check-item ${item.checked ? 'checked' : ''}" data-check-index="${i}">
                                <input type="checkbox" ${item.checked ? 'checked' : ''} data-note-id="${note.id}" data-index="${i}">
                                <span>${this.escapeHtml(item.text)}</span>
                            </div>
                        `).join('')}
                        ${note.checkItems.length > 3 ? `
                            <div style="color: var(--text-muted); font-size: 0.8rem;">
                                +${note.checkItems.length - 3} daha...
                            </div>
                        ` : ''}
                    </div>
                ` : ''}
                
                <div class="note-meta">
                    <span>📅 ${expiryText}</span>
                    <div class="note-actions">
                        ${isExpired ? `
                            <button class="note-action-btn restore-note" data-id="${note.id}" title="Geri Yükle">♻️</button>
                        ` : ''}
                        <button class="note-action-btn view-note" data-id="${note.id}" title="Oku/Düzenle">👁️</button>
                        <button class="note-action-btn edit-note" data-id="${note.id}" title="Detaylı Düzenle">✏️</button>
                        <button class="note-action-btn delete-note" data-id="${note.id}" title="Sil">🗑️</button>
                    </div>
                </div>
            </div>
        `;
    },

    // Event listener'ları bağla
    // Event listener'ları bağla (Statik elementler için)
    bindEvents() {
        // Arşiv toggle butonu
        document.getElementById('toggle-archive-btn')?.addEventListener('click', () => {
            this.showArchived = !this.showArchived;
            this.selectedFilters.clear(); // Filtre sıfırla
            this.currentSubFilter = null;
            App.navigateTo('notes');
        });

        // Not ekleme butonu
        document.getElementById('add-note-btn')?.addEventListener('click', () => {
            this.showAddModal();
        });

        // Kategori yönetimi butonu
        document.getElementById('manage-categories-btn')?.addEventListener('click', () => {
            this.showCategoryManager();
        });

        // Filtre butonları (ana kategori) - Hover ile dropdown açma
        document.querySelectorAll('.notes-filters .filter-dropdown').forEach(dropdown => {
            const btn = dropdown.querySelector('.filter-btn');

            // Eğer alt kategori varsa hover mantığı
            if (btn.classList.contains('has-children')) {
                dropdown.addEventListener('mouseenter', () => {
                    dropdown.classList.add('active');
                });

                dropdown.addEventListener('mouseleave', () => {
                    dropdown.classList.remove('active');
                });
            }

            // Tıklama ile filtreleme
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const filter = btn.dataset.filter;

                if (filter === 'all') {
                    this.selectedFilters.clear();
                    this.currentSubFilter = null;
                } else {
                    if (this.selectedFilters.has(filter)) {
                        this.selectedFilters.delete(filter);
                        if (this.selectedFilters.size !== 1) {
                            this.currentSubFilter = null;
                        }
                    } else {
                        this.selectedFilters.add(filter);
                        this.currentSubFilter = null;
                    }
                }
                this.refresh();
            });
        });

        // Alt kategori seçimi
        document.querySelectorAll('.subcategory-item').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();

                const filter = btn.dataset.filter;
                const parts = filter.split(':');
                const parentCat = parts[0];
                const isSub = parts.length > 1;

                if (isSub) {
                    // Alt kategori toggling
                    if (this.selectedFilters.has(parentCat)) {
                        this.selectedFilters.delete(parentCat);
                    }

                    if (this.selectedFilters.has(filter)) {
                        this.selectedFilters.delete(filter);
                    } else {
                        this.selectedFilters.add(filter);
                    }
                } else {
                    // Ana kategori (Tümü) toggling
                    if (this.selectedFilters.has(filter)) {
                        this.selectedFilters.delete(filter);
                    } else {
                        this.selectedFilters.add(filter);
                        // Alt kategorileri temizle
                        Array.from(this.selectedFilters).forEach(f => {
                            if (f.startsWith(filter + ':')) {
                                this.selectedFilters.delete(f);
                            }
                        });
                    }
                }
                this.refresh();
            });
        });

        // Breadcrumb navigasyonu
        document.querySelectorAll('.breadcrumb-item').forEach(item => {
            item.addEventListener('click', () => {
                const filter = item.dataset.filter;
                if (filter === 'all') {
                    this.selectedFilters.clear();
                    this.currentSubFilter = null;
                    this.refresh();
                }
            });
        });

        // Dinamik eventleri de bağla (ilk render için)
        this.bindDynamicEvents();
    },

    // Dinamik elementler (Not kartları vb) için listenerlar
    bindDynamicEvents() {
        // İlk not ekleme butonu (Empty state)
        document.getElementById('add-first-note')?.addEventListener('click', () => {
            this.showAddModal();
        });

        // Not kartı işlemleri
        document.querySelectorAll('.view-note').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.showReadModal(btn.dataset.id);
            });
        });

        document.querySelectorAll('.edit-note').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.showEditModal(btn.dataset.id);
            });
        });

        document.querySelectorAll('.delete-note').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const noteId = btn.dataset.id;
                App.showConfirm('Bu notu silmek istediğinize emin misiniz?', () => {
                    Storage.deleteNote(noteId);
                    App.showToast('Not silindi', 'success');
                    this.refresh();
                });
            });
        });

        // Geri yükle butonu (arşivden çıkar)
        document.querySelectorAll('.restore-note').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const noteId = btn.dataset.id;
                // Not süresini 1 hafta sonrasına ayarla ve isExpired'ı kaldır
                const oneWeekLater = new Date();
                oneWeekLater.setDate(oneWeekLater.getDate() + 7);
                Storage.updateNote(noteId, {
                    isExpired: false,
                    expiredNotified: false,
                    expiresAt: oneWeekLater.toISOString()
                });
                App.showToast('Not aktif edildi (1 hafta süre verildi)', 'success');
                this.refresh();
            });
        });

        // Checkbox işlemleri
        document.querySelectorAll('.note-check-item input').forEach(checkbox => {
            checkbox.addEventListener('change', (e) => {
                const noteId = e.target.dataset.noteId;
                const index = parseInt(e.target.dataset.index);
                const note = Storage.getNotes().find(n => n.id === noteId);

                if (note && note.checkItems) {
                    note.checkItems[index].checked = e.target.checked;
                    Storage.updateNote(noteId, { checkItems: note.checkItems });
                    this.refresh();
                }
            });
        });
    },

    // Kategori yönetimi modalı
    showCategoryManager() {
        const categories = this.getCategories();
        const modalBody = document.getElementById('modal-body');

        modalBody.innerHTML = `
            <div class="form-group">
                <div style="display: flex; gap: 8px; margin-bottom: 16px;">
                    <input type="text" class="form-input" id="new-category" placeholder="Yeni kategori adı">
                    <button class="btn btn-success" id="add-category-btn">➕ Ekle</button>
                </div>
            </div>
            
            <div class="categories-list" id="categories-list">
                ${categories.map((cat, i) => `
                    <div class="category-item-container" data-index="${i}">
                        <div class="category-item" style="display: flex; align-items: center; gap: 8px; padding: 12px; background: var(--bg-tertiary); border-radius: 8px; margin-bottom: 4px;">
                            <button class="btn btn-secondary toggle-subcats" style="padding: 6px 8px; font-size: 0.7rem;" title="Alt kategorileri göster/gizle">
                                ${cat.subcategories.length > 0 ? '▼' : '▶'}
                            </button>
                            <input type="text" class="form-input category-input" value="${this.escapeHtml(cat.name)}" style="flex: 1;">
                            <button class="btn btn-secondary delete-category" data-index="${i}" style="padding: 8px;">🗑️</button>
                        </div>
                        <div class="subcategories-section" style="margin-left: 40px; margin-bottom: 12px; ${cat.subcategories.length === 0 ? 'display: none;' : ''}">
                            <div class="subcategories-list">
                                ${cat.subcategories.map((sub, j) => `
                                    <div class="subcategory-item" style="display: flex; align-items: center; gap: 8px; padding: 8px; background: var(--bg-card); border-radius: 6px; margin-bottom: 4px;">
                                        <span style="color: var(--text-muted);">↳</span>
                                        <input type="text" class="form-input subcategory-input" value="${this.escapeHtml(sub)}" style="flex: 1; font-size: 0.9rem;">
                                        <button class="btn btn-secondary delete-subcategory" style="padding: 6px;">🗑️</button>
                                    </div>
                                `).join('')}
                            </div>
                            <div style="display: flex; gap: 8px; margin-top: 4px;">
                                <input type="text" class="form-input new-subcategory-input" placeholder="Yeni alt kategori" style="flex: 1; font-size: 0.85rem;">
                                <button class="btn btn-secondary add-subcategory-btn" style="padding: 6px 10px; font-size: 0.85rem;">➕</button>
                            </div>
                        </div>
                    </div>
                `).join('')}
            </div>
            
            <div class="form-group" style="margin-top: 16px;">
                <button class="btn btn-secondary" id="reset-categories-btn" style="width: 100%;">
                    🔄 Varsayılana Sıfırla
                </button>
            </div>
        `;

        document.getElementById('modal-title').textContent = 'Kategorileri Yönet';
        document.getElementById('modal-footer').style.display = 'flex';
        document.getElementById('modal-confirm').textContent = 'Kaydet';

        App.showModal();

        // Yeni kategori ekleme
        document.getElementById('add-category-btn').addEventListener('click', () => {
            const input = document.getElementById('new-category');
            const name = input.value.trim();
            if (name) {
                const container = document.getElementById('categories-list');
                const index = container.children.length;
                const div = document.createElement('div');
                div.className = 'category-item-container';
                div.dataset.index = index;
                div.innerHTML = `
                    <div class="category-item" style="display: flex; align-items: center; gap: 8px; padding: 12px; background: var(--bg-tertiary); border-radius: 8px; margin-bottom: 4px;">
                        <button class="btn btn-secondary toggle-subcats" style="padding: 6px 8px; font-size: 0.7rem;" title="Alt kategorileri göster/gizle">▶</button>
                        <input type="text" class="form-input category-input" value="${this.escapeHtml(name)}" style="flex: 1;">
                        <button class="btn btn-secondary delete-category" style="padding: 8px;">🗑️</button>
                    </div>
                    <div class="subcategories-section" style="margin-left: 40px; margin-bottom: 12px; display: none;">
                        <div class="subcategories-list"></div>
                        <div style="display: flex; gap: 8px; margin-top: 4px;">
                            <input type="text" class="form-input new-subcategory-input" placeholder="Yeni alt kategori" style="flex: 1; font-size: 0.85rem;">
                            <button class="btn btn-secondary add-subcategory-btn" style="padding: 6px 10px; font-size: 0.85rem;">➕</button>
                        </div>
                    </div>
                `;
                this.bindCategoryItemEvents(div);
                container.appendChild(div);
                input.value = '';
            }
        });

        // Mevcut kategorilere event bağla
        document.querySelectorAll('.category-item-container').forEach(container => {
            this.bindCategoryItemEvents(container);
        });

        // Sıfırlama
        document.getElementById('reset-categories-btn').addEventListener('click', () => {
            App.showConfirm('Kategorileri varsayılana sıfırlamak istediğinize emin misiniz?', () => {
                this.saveCategories(null);
                App.hideModal();
                App.navigateTo('notes');
                App.showToast('Kategoriler sıfırlandı', 'success');
            });
        });

        // Kaydet
        document.getElementById('modal-confirm').onclick = () => {
            const newCategories = [];
            document.querySelectorAll('.category-item-container').forEach(container => {
                const nameInput = container.querySelector('.category-input');
                const name = nameInput.value.trim();
                if (name) {
                    const subcategories = [];
                    container.querySelectorAll('.subcategory-input').forEach(subInput => {
                        const subName = subInput.value.trim();
                        if (subName && !subcategories.includes(subName)) {
                            subcategories.push(subName);
                        }
                    });
                    newCategories.push({ name, subcategories });
                }
            });

            if (newCategories.length > 0) {
                this.saveCategories(newCategories);
                App.hideModal();
                App.navigateTo('notes');
                App.showToast('Kategoriler kaydedildi', 'success');
            } else {
                App.showToast('En az bir kategori olmalı', 'error');
            }
        };
    },

    // Kategori item event bağlama
    bindCategoryItemEvents(container) {
        // Kategori silme
        container.querySelector('.delete-category')?.addEventListener('click', () => {
            App.showConfirm('Bu kategoriyi silmek istediğinize emin misiniz?', () => {
                container.remove();
            });
        });

        // Toggle subcategories
        container.querySelector('.toggle-subcats')?.addEventListener('click', () => {
            const section = container.querySelector('.subcategories-section');
            const btn = container.querySelector('.toggle-subcats');
            const isHidden = section.style.display === 'none';
            section.style.display = isHidden ? 'block' : 'none';
            btn.textContent = isHidden ? '▼' : '▶';
        });

        // Alt kategori ekleme
        container.querySelector('.add-subcategory-btn')?.addEventListener('click', () => {
            const input = container.querySelector('.new-subcategory-input');
            const name = input.value.trim();
            if (name) {
                const list = container.querySelector('.subcategories-list');
                const div = document.createElement('div');
                div.className = 'subcategory-item';
                div.style.cssText = 'display: flex; align-items: center; gap: 8px; padding: 8px; background: var(--bg-card); border-radius: 6px; margin-bottom: 4px;';
                div.innerHTML = `
                    <span style="color: var(--text-muted);">↳</span>
                    <input type="text" class="form-input subcategory-input" value="${this.escapeHtml(name)}" style="flex: 1; font-size: 0.9rem;">
                    <button class="btn btn-secondary delete-subcategory" style="padding: 6px;">🗑️</button>
                `;
                div.querySelector('.delete-subcategory').addEventListener('click', () => div.remove());
                list.appendChild(div);
                input.value = '';

                // Show section if hidden
                container.querySelector('.subcategories-section').style.display = 'block';
                container.querySelector('.toggle-subcats').textContent = '▼';
            }
        });

        // Alt kategori silme (mevcut)
        container.querySelectorAll('.delete-subcategory').forEach(btn => {
            btn.addEventListener('click', () => {
                btn.closest('.subcategory-item').remove();
            });
        });
    },

    // Not ekleme modalı
    showAddModal(presetDate = null) {
        const modalBody = document.getElementById('modal-body');
        modalBody.innerHTML = `
            <div class="form-group">
                <label class="form-label">Başlık *</label>
                <input type="text" class="form-input" id="note-title" placeholder="Not başlığı">
            </div>
            
            <div class="form-group">
                <label class="form-label">İçerik</label>
                <textarea class="form-textarea" id="note-content" placeholder="Not içeriği..."></textarea>
            </div>
            
            <div class="form-group">
                <label class="form-label">Kategoriler</label>
                <div class="category-checkbox-list" id="note-categories">
                    ${this.getCategories().map(cat => `
                        <div class="category-checkbox-group">
                            <label class="form-checkbox category-main-checkbox">
                                <input type="checkbox" name="note-category" value="${cat.name}">
                                <span>${cat.name}</span>
                            </label>
                            ${cat.subcategories.length > 0 ? `
                                <div class="subcategory-checkboxes" style="margin-left: 24px; display: none;">
                                    ${cat.subcategories.map(sub => `
                                        <label class="form-checkbox">
                                            <input type="checkbox" name="note-subcategory" value="${cat.name}:${sub}" data-parent="${cat.name}">
                                            <span>↳ ${sub}</span>
                                        </label>
                                    `).join('')}
                                </div>
                            ` : ''}
                        </div>
                    `).join('')}
                </div>
            </div>
            
            <div class="form-row">
                <div class="form-group">
                    <label class="form-label">Bitiş Tarihi</label>
                    <input type="date" class="form-input" id="note-date" value="${presetDate || ''}">
                </div>
                <div class="form-group">
                    <label class="form-label">Saat</label>
                    <input type="time" class="form-input" id="note-time">
                </div>
            </div>
            
            <div class="form-group">
                <label class="form-checkbox">
                    <input type="checkbox" id="note-unlimited">
                    <span>Sınırsız süre</span>
                </label>
            </div>
            
            <div class="form-group">
                <label class="form-label">Kontrol Listesi</label>
                <div id="check-items-container"></div>
                <button type="button" class="btn btn-secondary" id="add-check-item" style="width: 100%; margin-top: 8px;">
                    ➕ Madde Ekle
                </button>
            </div>
        `;

        document.getElementById('modal-title').textContent = 'Yeni Not Ekle';
        document.getElementById('modal-footer').style.display = 'flex';
        document.getElementById('modal-confirm').textContent = 'Kaydet';

        // Ana kategori checkbox'ları - alt kategorileri göster/gizle
        document.querySelectorAll('input[name="note-category"]').forEach(checkbox => {
            checkbox.addEventListener('change', (e) => {
                const group = e.target.closest('.category-checkbox-group');
                const subcategories = group.querySelector('.subcategory-checkboxes');
                if (subcategories) {
                    subcategories.style.display = e.target.checked ? 'block' : 'none';
                    // Ana kategori işaretlenmezse alt kategorileri de kaldır
                    if (!e.target.checked) {
                        subcategories.querySelectorAll('input[type="checkbox"]').forEach(sub => {
                            sub.checked = false;
                        });
                    }
                }
            });
        });

        // Sınırsız süre checkbox'ı
        document.getElementById('note-unlimited').addEventListener('change', (e) => {
            const dateInput = document.getElementById('note-date');
            const timeInput = document.getElementById('note-time');
            dateInput.disabled = e.target.checked;
            timeInput.disabled = e.target.checked;
        });

        // Kontrol listesi madde ekleme
        document.getElementById('add-check-item').addEventListener('click', () => {
            this.addCheckItemInput();
        });

        // Kaydet butonu
        document.getElementById('modal-confirm').onclick = () => {
            this.saveNote();
        };

        App.showModal();
    },

    // Kontrol listesi input'u ekle
    addCheckItemInput() {
        const container = document.getElementById('check-items-container');
        const div = document.createElement('div');
        div.style.cssText = 'display: flex; gap: 8px; margin-bottom: 8px;';
        div.innerHTML = `
            <input type="text" class="form-input check-item-input" placeholder="Madde metni">
            <button type="button" class="btn btn-secondary remove-check-item" style="padding: 8px;">🗑️</button>
        `;

        div.querySelector('.remove-check-item').addEventListener('click', () => {
            div.remove();
        });

        container.appendChild(div);
    },

    // Notu kaydet
    saveNote() {
        const title = document.getElementById('note-title').value.trim();

        if (!title) {
            App.showToast('Başlık gerekli', 'error');
            return;
        }

        // Seçili kategorileri topla
        const categories = [];
        document.querySelectorAll('input[name="note-category"]:checked').forEach(checkbox => {
            categories.push(checkbox.value);
        });
        document.querySelectorAll('input[name="note-subcategory"]:checked').forEach(checkbox => {
            categories.push(checkbox.value);
        });

        const note = {
            title,
            content: document.getElementById('note-content').value.trim(),
            categories: categories.length > 0 ? categories : ['Genel'],
            isUnlimited: document.getElementById('note-unlimited').checked,
            checkItems: []
        };

        // Tarih/saat ekle
        if (!note.isUnlimited) {
            const date = document.getElementById('note-date').value;
            const time = document.getElementById('note-time').value || '23:59';
            if (date) {
                note.expiresAt = `${date}T${time}:00`;
            }
        }

        // Kontrol listesi
        document.querySelectorAll('.check-item-input').forEach(input => {
            const text = input.value.trim();
            if (text) {
                note.checkItems.push({ text, checked: false });
            }
        });

        Storage.addNote(note);
        App.showToast('Not eklendi', 'success');
        App.hideModal();
        this.refresh();
    },

    // Not okuma modu / Hızlı düzenleme
    showReadModal(noteId) {
        const note = Storage.getNotes().find(n => n.id === noteId);
        if (!note) return;

        const modalBody = document.getElementById('modal-body');
        modalBody.innerHTML = `
            <div class="read-mode-container">
                <div class="form-group">
                    <input type="text" class="form-input read-mode-title" id="read-note-title" value="${this.escapeHtml(note.title)}" placeholder="Başlık">
                </div>
                <div class="form-group" style="flex: 1; display: flex; overflow: hidden;">
                    <textarea class="form-textarea read-mode-content" id="read-note-content" placeholder="İçerik...">${this.escapeHtml(note.content || '')}</textarea>
                </div>
                <div style="font-size: 0.8rem; color: var(--text-muted); margin-top: 8px; text-align: right;">
                    Son düzenleme: ${new Date(note.updatedAt || note.createdAt).toLocaleString('tr-TR')}
                </div>
            </div>
        `;

        // Modal stilini genişlet
        const modal = document.getElementById('modal');
        modal.style.maxWidth = '900px';
        modal.style.height = '90vh';
        modal.style.maxHeight = '95vh'; // CSS'teki 90vh sınırını aş
        const mBody = modal.querySelector('.modal-body');
        // mBody.style.height'i manuel ayarlamaya gerek yok, flex:1 ile dolacak
        mBody.style.overflowY = 'hidden'; // İçerik kendi içinde scroll olacak (textarea scroll olur)

        document.getElementById('modal-title').textContent = 'Not Okuma';
        document.getElementById('modal-footer').style.display = 'flex';
        document.getElementById('modal-confirm').textContent = 'Kaydet';

        // Modal kapanırken stilleri temizle
        const originalHideModal = App.hideModal;
        App.hideModal = () => {
            modal.style.maxWidth = '';
            modal.style.height = '';
            modal.style.maxHeight = '';
            mBody.style.overflowY = '';

            originalHideModal.call(App);
            App.hideModal = originalHideModal; // Restore original
        };

        // Kaydet butonu
        document.getElementById('modal-confirm').onclick = () => {
            const title = document.getElementById('read-note-title').value.trim();
            const content = document.getElementById('read-note-content').value.trim();

            if (!title) {
                App.showToast('Başlık gerekli', 'error');
                return;
            }

            Storage.updateNote(noteId, { title, content });
            App.showToast('Not güncellendi', 'success');
            App.hideModal(); // Restore edilen hideModal çağrılır
            this.refresh();
        };

        App.showModal();
    },

    // Düzenleme modalı
    showEditModal(noteId) {
        const note = Storage.getNotes().find(n => n.id === noteId);
        if (!note) return;

        const modalBody = document.getElementById('modal-body');
        modalBody.innerHTML = `
            <div class="form-group">
                <label class="form-label">Başlık *</label>
                <input type="text" class="form-input" id="note-title" value="${this.escapeHtml(note.title)}">
            </div>
            
            <div class="form-group">
                <label class="form-label">İçerik</label>
                <textarea class="form-textarea" id="note-content">${this.escapeHtml(note.content || '')}</textarea>
            </div>
            
            <div class="form-group">
                <label class="form-label">Kategoriler</label>
                <div class="category-checkbox-list" id="note-categories">
                    ${this.getCategories().map(cat => {
            const noteCategories = note.categories || (note.category ? [note.category + (note.subcategory ? ':' + note.subcategory : '')] : []);
            const isCatChecked = noteCategories.some(c => c === cat.name || c.startsWith(cat.name + ':'));
            return `
                        <div class="category-checkbox-group">
                            <label class="form-checkbox category-main-checkbox">
                                <input type="checkbox" name="note-category" value="${cat.name}" ${isCatChecked ? 'checked' : ''}>
                                <span>${cat.name}</span>
                            </label>
                            ${cat.subcategories.length > 0 ? `
                                <div class="subcategory-checkboxes" style="margin-left: 24px; ${isCatChecked ? '' : 'display: none;'}">
                                    ${cat.subcategories.map(sub => {
                const fullSub = cat.name + ':' + sub;
                const isSubChecked = noteCategories.includes(fullSub);
                return `
                                        <label class="form-checkbox">
                                            <input type="checkbox" name="note-subcategory" value="${fullSub}" data-parent="${cat.name}" ${isSubChecked ? 'checked' : ''}>
                                            <span>↳ ${sub}</span>
                                        </label>
                                    `}).join('')}
                                </div>
                            ` : ''}
                        </div>
                    `}).join('')}
                </div>
            </div>
            
            <div class="form-row">
                <div class="form-group">
                    <label class="form-label">Bitiş Tarihi</label>
                    <input type="date" class="form-input" id="note-date" 
                        value="${note.expiresAt ? note.expiresAt.split('T')[0] : ''}"
                        ${note.isUnlimited ? 'disabled' : ''}>
                </div>
                <div class="form-group">
                    <label class="form-label">Saat</label>
                    <input type="time" class="form-input" id="note-time"
                        value="${note.expiresAt ? note.expiresAt.split('T')[1]?.substring(0, 5) : ''}"
                        ${note.isUnlimited ? 'disabled' : ''}>
                </div>
            </div>
            
            <div class="form-group">
                <label class="form-checkbox">
                    <input type="checkbox" id="note-unlimited" ${note.isUnlimited ? 'checked' : ''}>
                    <span>Sınırsız süre</span>
                </label>
            </div>
            
            <div class="form-group">
                <label class="form-checkbox">
                    <input type="checkbox" id="note-expired" ${note.isExpired ? 'checked' : ''}>
                    <span>Tamamlandı / Süresi doldu</span>
                </label>
            </div>
            
            <div class="form-group">
                <label class="form-label">Kontrol Listesi</label>
                <div id="check-items-container">
                    ${(note.checkItems || []).map((item, i) => `
                        <div style="display: flex; gap: 8px; margin-bottom: 8px;">
                            <input type="text" class="form-input check-item-input" value="${this.escapeHtml(item.text)}">
                            <button type="button" class="btn btn-secondary remove-check-item" style="padding: 8px;">🗑️</button>
                        </div>
                    `).join('')}
                </div>
                <button type="button" class="btn btn-secondary" id="add-check-item" style="width: 100%; margin-top: 8px;">
                    ➕ Madde Ekle
                </button>
            </div>
        `;

        document.getElementById('modal-title').textContent = 'Notu Düzenle';
        document.getElementById('modal-footer').style.display = 'flex';
        document.getElementById('modal-confirm').textContent = 'Güncelle';

        // Ana kategori checkbox'ları - alt kategorileri göster/gizle
        document.querySelectorAll('input[name="note-category"]').forEach(checkbox => {
            checkbox.addEventListener('change', (e) => {
                const group = e.target.closest('.category-checkbox-group');
                const subcategories = group.querySelector('.subcategory-checkboxes');
                if (subcategories) {
                    subcategories.style.display = e.target.checked ? 'block' : 'none';
                    if (!e.target.checked) {
                        subcategories.querySelectorAll('input[type="checkbox"]').forEach(sub => {
                            sub.checked = false;
                        });
                    }
                }
            });
        });

        // Sınırsız süre checkbox'ı
        document.getElementById('note-unlimited').addEventListener('change', (e) => {
            document.getElementById('note-date').disabled = e.target.checked;
            document.getElementById('note-time').disabled = e.target.checked;
        });

        // Silme butonları
        document.querySelectorAll('.remove-check-item').forEach(btn => {
            btn.addEventListener('click', () => btn.parentElement.remove());
        });

        // Madde ekleme
        document.getElementById('add-check-item').addEventListener('click', () => {
            this.addCheckItemInput();
        });

        // Güncelle butonu
        document.getElementById('modal-confirm').onclick = () => {
            this.updateNote(noteId);
        };

        App.showModal();
    },

    // Notu güncelle
    updateNote(noteId) {
        const title = document.getElementById('note-title').value.trim();

        if (!title) {
            App.showToast('Başlık gerekli', 'error');
            return;
        }

        // Seçili kategorileri topla (yeni checkbox yapısı)
        const categories = [];
        document.querySelectorAll('input[name="note-category"]:checked').forEach(checkbox => {
            categories.push(checkbox.value);
        });
        document.querySelectorAll('input[name="note-subcategory"]:checked').forEach(checkbox => {
            categories.push(checkbox.value);
        });

        const updates = {
            title,
            content: document.getElementById('note-content').value.trim(),
            categories: categories.length > 0 ? categories : ['Genel'],
            isUnlimited: document.getElementById('note-unlimited').checked,
            isExpired: document.getElementById('note-expired').checked,
            checkItems: []
        };

        // Tarih/saat
        if (!updates.isUnlimited) {
            const date = document.getElementById('note-date').value;
            const time = document.getElementById('note-time').value || '23:59';
            if (date) {
                updates.expiresAt = `${date}T${time}:00`;
            }
        } else {
            updates.expiresAt = null;
        }

        // Kontrol listesi
        document.querySelectorAll('.check-item-input').forEach(input => {
            const text = input.value.trim();
            if (text) {
                updates.checkItems.push({ text, checked: false });
            }
        });

        Storage.updateNote(noteId, updates);
        App.showToast('Not güncellendi', 'success');
        App.hideModal();
        this.refresh();
    },

    // Sayfayı yenile
    refresh() {
        const container = document.getElementById('notes-grid');
        if (container) {
            const notes = this.getFilteredNotes();
            container.innerHTML = notes.length > 0 ?
                notes.map(note => this.renderNoteCard(note)).join('') :
                `<div class="empty-state" style="grid-column: 1 / -1;">
                    <div class="empty-state-icon">📝</div>
                    <div class="empty-state-text">Henüz not eklenmemiş</div>
                </div>`;
            this.bindDynamicEvents();
        }

        // Filtre butonlarını güncelle
        document.querySelectorAll('.notes-filters .filter-btn').forEach(btn => {
            const filter = btn.dataset.filter;
            let isActive = false;

            if (filter === 'all') {
                isActive = this.selectedFilters.size === 0;
            } else {
                isActive = Array.from(this.selectedFilters).some(f => f === filter || f.startsWith(filter + ':'));
            }

            btn.classList.toggle('active', isActive);
        });

        // Breadcrumb güncelle
        let breadcrumb = document.querySelector('.filter-breadcrumb');
        if (this.selectedFilters.size > 0) {
            const breadcrumbHtml = `
                <span class="breadcrumb-item" data-filter="all">Tümü</span>
                <span class="breadcrumb-separator">›</span>
                <span class="breadcrumb-item current">
                    ${this.selectedFilters.size > 5 ?
                    Array.from(this.selectedFilters).slice(0, 5).join(', ') + '...' :
                    Array.from(this.selectedFilters).join(', ')}
                </span>
            `;
            if (breadcrumb) {
                breadcrumb.innerHTML = breadcrumbHtml;
            } else {
                // Breadcrumb yoksa oluştur
                breadcrumb = document.createElement('div');
                breadcrumb.className = 'filter-breadcrumb';
                breadcrumb.innerHTML = breadcrumbHtml;
                const notesGrid = document.getElementById('notes-grid');
                if (notesGrid) {
                    notesGrid.parentNode.insertBefore(breadcrumb, notesGrid);
                }
            }
            // Breadcrumb tıklama olayını bağla
            breadcrumb.querySelector('.breadcrumb-item[data-filter="all"]')?.addEventListener('click', () => {
                this.selectedFilters.clear();
                this.currentSubFilter = null;
                this.refresh();
            });
        } else if (breadcrumb) {
            breadcrumb.remove();
        }

        // Filtre butonlarını güncelle (dropdown ve checkmark)
        document.querySelectorAll('.notes-filters .filter-btn').forEach(btn => {
            const filter = btn.dataset.filter;
            if (filter !== 'all') {
                const isActive = Array.from(this.selectedFilters).some(f => f === filter || f.startsWith(filter + ':'));
                // Dropdown yönetimi
                const dropdownContainer = btn.closest('.filter-dropdown');
                if (dropdownContainer) {
                    const shouldOpenDropdown = isActive && this.selectedFilters.size === 1;
                    dropdownContainer.classList.toggle('active', shouldOpenDropdown);

                    // Alt kategorileri güncelle
                    dropdownContainer.querySelectorAll('.subcategory-item').forEach(subBtn => {
                        const subFilter = subBtn.dataset.filter;
                        const isSubActive = this.selectedFilters.has(subFilter);
                        subBtn.classList.toggle('active', isSubActive);

                        let checkmark = Array.from(subBtn.children).find(c => c.textContent === '✓');
                        if (isSubActive && !checkmark) {
                            const span = document.createElement('span');
                            span.style.marginLeft = 'auto';
                            span.textContent = '✓';
                            subBtn.appendChild(span);
                        } else if (!isSubActive && checkmark) {
                            checkmark.remove();
                        }
                    });
                }

                // Checkmark yönetimi
                let checkmark = Array.from(btn.children).find(c => c.textContent === '✓');

                if (isActive && !checkmark) {
                    const span = document.createElement('span');
                    span.style.marginLeft = '4px';
                    span.textContent = '✓';

                    const arrow = btn.querySelector('.dropdown-arrow');
                    if (arrow) {
                        btn.insertBefore(span, arrow);
                    } else {
                        btn.appendChild(span);
                    }
                } else if (!isActive && checkmark) {
                    checkmark.remove();
                }
            }
        });
    },

    formatDate(dateStr) {
        if (!dateStr) return '';
        const date = new Date(dateStr);
        return date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' });
    },

    escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
};
