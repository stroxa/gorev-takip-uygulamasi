/**
 * Tasks Module - Görevler yönetimi
 */
const Tasks = {
    selectedFilters: new Set(), // Çoklu görev tipi seçimi
    _modalConfirmHandler: null, // Modal onclick handler referansı
    _documentClickHandler: null, // Document click handler referansı
    isArchiveView: false, // Arşiv görünümü aktif mi?

    // Modal confirm handler'ını temizle ve yeni handler ata
    setModalConfirmHandler(handler) {
        const btn = document.getElementById('modal-confirm');
        if (btn) {
            // Eski handler'ı kaldır
            if (this._modalConfirmHandler) {
                btn.removeEventListener('click', this._modalConfirmHandler);
            }
            // Yeni handler'ı kaydet ve ekle
            this._modalConfirmHandler = handler;
            btn.addEventListener('click', handler);
        }
    },

    defaultTaskTypes: [
        { value: 'home', label: 'Ev', icon: '🏠', subcategories: [] },
        { value: 'work', label: 'İş', icon: '💼', subcategories: [] },
        { value: 'daily', label: 'Günlük', icon: '📅', subcategories: [] },
        { value: 'other', label: 'Diğer', icon: '📌', subcategories: [] }
    ],
    dayNames: ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'],

    // Görev türlerini al
    getTaskTypes() {
        const saved = Storage.load('productivity-task-types', null);
        return saved || this.defaultTaskTypes;
    },

    // Görev türlerini kaydet
    saveTaskTypes(types) {
        Storage.save('productivity-task-types', types);
    },

    get taskTypes() {
        return this.getTaskTypes();
    },

    // Sonraki tekrarlama görevini oluştur
    createNextRecurrence(task) {
        if (!task.startDate || !task.recurrence || task.recurrence === 'none') return;

        // Bugünü baz al (görevin eski tarihi geçmişte olabilir)
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        let nextDate = new Date(today);

        console.log('=== createNextRecurrence DEBUG ===');
        console.log('Görev:', task.title);
        console.log('Görev tarihi:', task.startDate);
        console.log('Bugün:', today.toLocaleDateString('tr-TR'));

        switch (task.recurrence) {
            case 'daily':
                // Yarın
                nextDate.setDate(nextDate.getDate() + 1);
                break;

            case 'weekdays':
                // Bugünden sonraki ilk hafta içi gün
                do {
                    nextDate.setDate(nextDate.getDate() + 1);
                } while (nextDate.getDay() === 0 || nextDate.getDay() === 6);
                break;

            case 'weekly':
                // Görevin orijinal gününü bul ve bir sonraki o güne ayarla
                const originalDay = new Date(task.startDate).getDay();
                nextDate.setDate(nextDate.getDate() + 1); // En az yarın
                while (nextDate.getDay() !== originalDay) {
                    nextDate.setDate(nextDate.getDate() + 1);
                }
                break;

            case 'custom':
                if (!task.recurrenceDays || task.recurrenceDays.length === 0) return;
                // Bugünden sonraki ilk seçili günü bul
                let found = false;
                for (let i = 1; i <= 7; i++) {
                    nextDate.setDate(nextDate.getDate() + 1);
                    if (task.recurrenceDays.includes(nextDate.getDay())) {
                        found = true;
                        break;
                    }
                }
                if (!found) return;
                break;

            default:
                return;
        }

        // Saat bilgisini koru
        const time = task.startDate.split('T')[1] || '00:00:00';

        // Yerel tarih formatı kullan (timezone sorunu önlemek için)
        const year = nextDate.getFullYear();
        const month = String(nextDate.getMonth() + 1).padStart(2, '0');
        const day = String(nextDate.getDate()).padStart(2, '0');
        const nextDateStr = `${year}-${month}-${day}T${time}`;

        // Yeni görev oluştur
        const newTask = {
            title: task.title,
            content: task.content,
            type: task.type,
            subcategory: task.subcategory,
            allDay: task.allDay,
            completed: false,
            subtasks: task.subtasks ? task.subtasks.map(st => ({ text: st.text, completed: false })) : [],
            startDate: nextDateStr,
            recurrence: task.recurrence,
            recurrenceDays: task.recurrenceDays
        };

        // Bitiş tarihi varsa, aynı farkı koru
        if (task.endDate) {
            const startMs = new Date(task.startDate).getTime();
            const endMs = new Date(task.endDate).getTime();
            const diffMs = endMs - startMs;
            const newEndDate = new Date(nextDate.getTime() + diffMs);
            newTask.endDate = newEndDate.toISOString();
        }

        console.log('Yeni görev tarihi:', nextDateStr);
        console.log('=== END DEBUG ===');

        Storage.addTask(newTask);
        App.showToast('Sonraki tekrar oluşturuldu', 'info');
    },

    // Geçmiş tarihli tekrarlayan görevlerin sonraki tekrarlarını oluştur
    processRecurringTasks() {
        const tasks = Storage.getTasks();
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

        tasks.forEach(task => {
            // Sadece tekrarlayan görevleri kontrol et
            if (!task.recurrence || task.recurrence === 'none' || !task.startDate) return;

            const taskDate = new Date(task.startDate);
            const taskDateOnly = new Date(taskDate.getFullYear(), taskDate.getMonth(), taskDate.getDate());

            // Eğer görev tarihi bugünden önceyse
            if (taskDateOnly < today) {
                // Bu görevin bugün veya gelecekte zaten bir kopyası var mı kontrol et
                const hasExistingFuture = tasks.some(t => {
                    if (t.id === task.id) return false;
                    if (t.title !== task.title) return false;
                    if (t.recurrence !== task.recurrence) return false;
                    if (!t.startDate) return false;

                    const tDate = new Date(t.startDate);
                    const tDateOnly = new Date(tDate.getFullYear(), tDate.getMonth(), tDate.getDate());
                    return tDateOnly >= today;
                });

                // Eğer gelecekte kopyası yoksa, sonraki tekrarı oluştur
                if (!hasExistingFuture) {
                    this.createNextRecurrenceUntilToday(task);
                }
            }
        });
    },

    // Bugüne kadar olan tekrarları oluştur (geçmiş günleri atla)
    createNextRecurrenceUntilToday(task) {
        if (!task.startDate || !task.recurrence || task.recurrence === 'none') return;

        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        let currentDate = new Date(task.startDate);

        // Bugüne veya geleceğe kadar ilerle
        let iterations = 0;
        const maxIterations = 365; // Sonsuz döngüyü önle

        while (iterations < maxIterations) {
            let nextDate = new Date(currentDate);

            switch (task.recurrence) {
                case 'daily':
                    nextDate.setDate(nextDate.getDate() + 1);
                    break;

                case 'weekdays':
                    do {
                        nextDate.setDate(nextDate.getDate() + 1);
                    } while (nextDate.getDay() === 0 || nextDate.getDay() === 6);
                    break;

                case 'weekly':
                    nextDate.setDate(nextDate.getDate() + 7);
                    break;

                case 'custom':
                    if (!task.recurrenceDays || task.recurrenceDays.length === 0) return;
                    let found = false;
                    for (let i = 1; i <= 7; i++) {
                        nextDate.setDate(nextDate.getDate() + 1);
                        if (task.recurrenceDays.includes(nextDate.getDay())) {
                            found = true;
                            break;
                        }
                    }
                    if (!found) return;
                    break;

                default:
                    return;
            }

            const nextDateOnly = new Date(nextDate.getFullYear(), nextDate.getMonth(), nextDate.getDate());

            // Bugüne ulaştıysak, görevi oluştur
            if (nextDateOnly >= today) {
                const time = task.startDate.split('T')[1] || '00:00:00';

                // Yerel tarih formatı kullan (timezone sorunu önlemek için)
                const year = nextDate.getFullYear();
                const month = String(nextDate.getMonth() + 1).padStart(2, '0');
                const dayNum = String(nextDate.getDate()).padStart(2, '0');
                const nextDateStr = `${year}-${month}-${dayNum}T${time}`;

                const newTask = {
                    title: task.title,
                    content: task.content,
                    type: task.type,
                    subcategory: task.subcategory,
                    allDay: task.allDay,
                    completed: false,
                    subtasks: task.subtasks ? task.subtasks.map(st => ({ text: st.text, completed: false })) : [],
                    startDate: nextDateStr,
                    recurrence: task.recurrence,
                    recurrenceDays: task.recurrenceDays,
                    difficulty: task.difficulty,
                    points: task.points
                };

                if (task.endDate) {
                    const startMs = new Date(task.startDate).getTime();
                    const endMs = new Date(task.endDate).getTime();
                    const diffMs = endMs - startMs;
                    const newEndDate = new Date(nextDate.getTime() + diffMs);
                    newTask.endDate = newEndDate.toISOString();
                }

                Storage.addTask(newTask);
                console.log(`Tekrarlayan görev oluşturuldu: ${task.title} - ${nextDateStr.split('T')[0]}`);
                return;
            }

            currentDate = nextDate;
            iterations++;
        }
    },

    // Görevler sayfasını render et
    render() {
        // Önce geçmiş tekrarlayan görevleri işle
        this.processRecurringTasks();

        const categorizedTasks = this.categorizeTasksByTime();
        const taskTypes = this.getTaskTypes();

        return `
            <div class="tasks-container">
                <div class="tasks-header">
                    <h1 class="tasks-title">${this.isArchiveView ? '📦 Arşiv' : '✅ Görevler'}</h1>
                    <div class="tasks-actions">
                        <button class="btn ${this.isArchiveView ? 'btn-primary' : 'btn-secondary'}" id="archive-btn">
                            ${this.isArchiveView ? '📝 Aktif Görevler' : '📦 Arşiv'}
                        </button>
                        <button class="btn btn-secondary" id="manage-types-btn">
                            📁 Türler
                        </button>
                        <button class="btn btn-primary" id="add-task-btn">
                            ➕ Yeni Görev
                        </button>
                    </div>
                </div>
                
                <div class="tasks-filters">
                    <button class="filter-btn ${this.selectedFilters.size === 0 ? 'active' : ''}" data-filter="all">
                        ${this.isArchiveView ? 'Arşiv Tümü' : 'Tümü'}
                    </button>
                    ${taskTypes.map(type => {
            const isSelected = this.selectedFilters.has(type.value);
            const hasSubcategories = type.subcategories && type.subcategories.length > 0;
            const selectedSubs = hasSubcategories ? type.subcategories.filter(s => this.selectedFilters.has(`${type.value}:${s.value}`)) : [];

            if (hasSubcategories) {
                return `
                        <div class="filter-dropdown" data-type="${type.value}" style="position: relative; display: inline-block;">
                            <button class="filter-btn ${isSelected || selectedSubs.length > 0 ? 'active' : ''}" data-filter="${type.value}">
                                ${type.icon} ${type.label}
                                ${isSelected ? '<span style="margin-left:4px">✓</span>' : ''}
                                <span class="dropdown-arrow">▾</span>
                            </button>
                            <div class="filter-dropdown-menu" style="display: none; position: absolute; top: 100%; left: 0; background: var(--bg-secondary); border-radius: 8px; box-shadow: 0 4px 12px rgba(0,0,0,0.2); z-index: 100; min-width: 150px; padding: 8px 0;">
                                <button class="filter-dropdown-item" data-filter="${type.value}" style="width: 100%; text-align: left; padding: 8px 16px; border: none; background: none; cursor: pointer; color: var(--text-primary);">
                                    Tümü (${type.label})
                                    ${isSelected ? '<span style="margin-left:4px">✓</span>' : ''}
                                </button>
                                ${type.subcategories.map(sub => {
                    const subSelected = this.selectedFilters.has(`${type.value}:${sub.value}`);
                    return `
                                        <button class="filter-dropdown-item" data-filter="${type.value}:${sub.value}" style="width: 100%; text-align: left; padding: 8px 16px; border: none; background: none; cursor: pointer; color: var(--text-primary);">
                                            ${sub.label}
                                            ${subSelected ? '<span style="margin-left:4px">✓</span>' : ''}
                                        </button>
                                    `;
                }).join('')}
                            </div>
                        </div>
                    `;
            }
            return `
                        <button class="filter-btn ${isSelected ? 'active' : ''}" data-filter="${type.value}">
                            ${type.icon} ${type.label}
                            ${isSelected ? '<span style="margin-left:4px">✓</span>' : ''}
                        </button>
                    `}).join('')}
                </div>
                
                <div class="tasks-boxes">
                    ${this.isArchiveView ? this.renderArchiveBoxes() : `
                        ${this.renderTaskBox('today', '📌 Bugün', categorizedTasks.today)}
                        ${this.renderTaskBox('week', '📆 Bu Hafta', categorizedTasks.week)}
                        ${this.renderTaskBox('month', '📅 Bu Ay', categorizedTasks.month)}
                        ${this.renderTaskBox('year', '📊 Bu Yıl', categorizedTasks.year)}
                        ${this.renderTaskBox('timeless', '⏳ Zamansız', categorizedTasks.timeless)}
                    `}
                </div>
            </div>
        `;
    },

    // Arşiv kutularını render et
    renderArchiveBoxes() {
        try {
            let tasks = Storage.getTasks() || [];

            // Filtreleme uygula
            if (this.selectedFilters.size > 0) {
                tasks = tasks.filter(t => {
                    if (this.selectedFilters.has(t.type)) return true;
                    if (t.subcategory && this.selectedFilters.has(`${t.type}:${t.subcategory}`)) return true;
                    for (const filter of this.selectedFilters) {
                        if (filter.startsWith(t.type + ':')) return true;
                    }
                    return false;
                });
            }

            const now = new Date();
            const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

            // Geçmiş görevleri filtrele (start date < today)
            const pastTasks = tasks.filter(task => {
                if (!task.startDate) return false;
                try {
                    const taskDate = new Date(task.startDate);
                    if (isNaN(taskDate.getTime())) return false; // Geçersiz tarih

                    // Sadece gün bazında karşılaştır
                    const tDate = new Date(taskDate.getFullYear(), taskDate.getMonth(), taskDate.getDate());
                    return tDate < today;
                } catch (e) {
                    return false;
                }
            });

            // Tarihe göre grupla
            const grouped = {};
            pastTasks.forEach(task => {
                const dateStr = task.startDate.split('T')[0];
                if (!grouped[dateStr]) {
                    grouped[dateStr] = { completed: [], incomplete: [] };
                }
                if (task.completed) {
                    grouped[dateStr].completed.push(task);
                } else {
                    grouped[dateStr].incomplete.push(task);
                }
            });

            const sortedDates = Object.keys(grouped).sort((a, b) => new Date(b) - new Date(a));

            if (sortedDates.length === 0) {
                return `
                    <div class="empty-state" style="padding: 40px; text-align: center;">
                        <div style="font-size: 3rem; margin-bottom: 16px;">📦</div>
                        <div style="font-size: 1.2rem; margin-bottom: 8px;">Arşiv Boş</div>
                        <div style="color: var(--text-muted);">Geçmişe ait görev bulunamadı.</div>
                    </div>
                `;
            }

            return sortedDates.map(dateStr => {
                const group = grouped[dateStr];
                const date = new Date(dateStr);
                const dateLabel = date.toLocaleDateString('tr-TR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

                return `
                    <div class="task-box archive-box">
                        <div class="task-box-header" style="background: var(--bg-tertiary); padding: 12px; border-radius: 8px; margin-bottom: 12px;">
                            <span class="task-box-title">${dateLabel}</span>
                            <span class="task-box-count">${group.completed.length + group.incomplete.length}</span>
                        </div>
                        <div class="archive-row" style="display: flex; gap: 16px; align-items: flex-start;">
                            <div class="archive-col completed" style="flex: 1; border-right: 1px solid var(--border-color); padding-right: 16px;">
                                <h4 style="margin-bottom: 8px; color: var(--success-color); font-size: 0.9rem;">✓ Tamamlananlar (${group.completed.length})</h4>
                                <div class="task-list">
                                    ${group.completed.map(t => this.renderTaskItem(t, 'archive')).join('')}
                                </div>
                            </div>
                            <div class="archive-col incomplete" style="flex: 1;">
                                <h4 style="margin-bottom: 8px; color: var(--danger-color); font-size: 0.9rem;">✗ Tamamlanmayanlar (${group.incomplete.length})</h4>
                                <div class="task-list">
                                    ${group.incomplete.map(t => this.renderTaskItem(t, 'archive')).join('')}
                                </div>
                            </div>
                        </div>
                    </div>
                `;
            }).join('');
        } catch (error) {
            console.error('Archive render error:', error);
            return `<div class="error-message">Arşiv yüklenirken bir hata oluştu: ${error.message}</div>`;
        }
    },

    // Görevleri zamana göre kategorize et
    categorizeTasksByTime() {
        let tasks = Storage.getTasks();

        if (this.selectedFilters.size > 0) {
            tasks = tasks.filter(t => {
                if (this.selectedFilters.has(t.type)) return true;
                if (t.subcategory && this.selectedFilters.has(`${t.type}:${t.subcategory}`)) return true;
                for (const filter of this.selectedFilters) {
                    if (filter.startsWith(t.type + ':')) return true;
                }
                return false;
            });
        }

        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);

        // Hafta başı ve sonu
        const todayDay = today.getDay(); // 0(Paz) - 6(Cmt)
        // Pazartesi başlangıç: Paz(0) -> 6, Pzt(1) -> 0
        const diffToMonday = todayDay === 0 ? 6 : todayDay - 1;

        const weekStart = new Date(today);
        weekStart.setDate(today.getDate() - diffToMonday); // Bu haftanın pazartesisi

        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekStart.getDate() + 7); // Gelecek haftanın pazartesisi

        const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
        const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1);

        const yearStart = new Date(now.getFullYear(), 0, 1);
        const yearEnd = new Date(now.getFullYear() + 1, 0, 1);

        const categorized = {
            today: [],
            week: [],
            month: [],
            year: [],
            timeless: []
        };

        tasks.forEach(task => {
            if (!task.startDate) {
                categorized.timeless.push(task);
                return;
            }

            const taskDate = new Date(task.startDate);
            // Gün karşılaştırması için saatleri sıfırla
            const tDateOnly = new Date(taskDate.getFullYear(), taskDate.getMonth(), taskDate.getDate());

            // Geçmiş görevleri (dünden öncekiler) aktif listede gösterme
            if (tDateOnly < today) {
                return;
            }

            if (taskDate >= today && taskDate < tomorrow) {
                categorized.today.push(task);
            } else if (taskDate >= weekStart && taskDate < weekEnd) {
                categorized.week.push(task);
            } else if (taskDate >= monthStart && taskDate < monthEnd) {
                categorized.month.push(task);
            } else if (taskDate >= yearStart && taskDate < yearEnd) {
                categorized.year.push(task);
            } else {
                categorized.timeless.push(task);
            }
        });

        return categorized;
    },

    // Görev kutusu render et
    renderTaskBox(id, title, tasks) {
        return `
            <div class="task-box" data-box="${id}">
                <div class="task-box-header">
                    <span class="task-box-title">${title}</span>
                    <span class="task-box-count">${tasks.length}</span>
                </div>
                <div class="task-box-content">
                    ${tasks.length > 0 ? tasks.map(task => this.renderTaskItem(task, id)).join('') : `
                        <div class="empty-state" style="padding: 24px;">
                            <div style="color: var(--text-muted); font-size: 0.9rem;">Görev yok</div>
                        </div>
                    `}
                </div>
            </div>
        `;
    },

    // Görev öğesi render et
    renderTaskItem(task, boxType = '') {
        const taskTypes = this.getTaskTypes();
        const type = taskTypes.find(t => t.value === task.type) ||
            taskTypes.find(t => t.value === 'other') ||
            { value: 'other', label: 'Diğer', icon: '📌', subcategories: [] };

        // Alt kategori etiketi
        let badgeLabel = type.label;
        if (task.subcategory && type.subcategories) {
            const sub = type.subcategories.find(s => s.value === task.subcategory);
            if (sub) {
                badgeLabel = `${type.label} / ${sub.label}`;
            }
        }

        // Haftadaki görevlerde gün adını göster
        let dateText = '';
        if (task.allDay) {
            dateText = 'Tüm gün';
        } else if (task.startDate) {
            const taskDate = new Date(task.startDate);
            const dayName = this.dayNames[taskDate.getDay()];
            if (boxType === 'week') {
                dateText = `${dayName}, ${this.formatDateTime(task.startDate)}`;
            } else {
                dateText = this.formatDateTime(task.startDate);
            }
        }

        // Tekrarlama göstergesi
        let recurrenceText = '';
        if (task.recurrence && task.recurrence !== 'none') {
            const recurrenceLabels = {
                'daily': '🔄 Günlük',
                'weekdays': '🔄 Hafta içi',
                'weekly': '🔄 Haftalık',
                'custom': '🔄 Özel'
            };
            recurrenceText = recurrenceLabels[task.recurrence] || '';
        }

        return `
            <div class="task-item ${task.completed ? 'completed' : ''}" data-id="${task.id}">
                <div class="task-item-header">
                    <input type="checkbox" class="task-checkbox" data-id="${task.id}" ${task.completed ? 'checked' : ''}>
                    <span class="task-item-title">${this.escapeHtml(task.title)}</span>
                    <span class="task-type-badge ${task.type}">${badgeLabel}</span>
                </div>
                
                ${task.content ? `<div class="task-item-content">${this.escapeHtml(task.content)}</div>` : ''}
                
                ${task.subtasks && task.subtasks.length > 0 ? `
                    <div class="task-subtasks">
                        ${task.subtasks.map((st, i) => `
                            <div class="task-subtask ${st.completed ? 'completed' : ''}" data-task-id="${task.id}" data-index="${i}">
                                <input type="checkbox" ${st.completed ? 'checked' : ''} class="subtask-checkbox" data-task-id="${task.id}" data-index="${i}">
                                <span>${this.escapeHtml(st.text)}</span>
                            </div>
                        `).join('')}
                    </div>
                ` : ''}
                
                <div class="task-item-meta">
                    <span>${dateText}${recurrenceText ? ` • ${recurrenceText}` : ''}</span>
                    <span style="margin-left:auto; font-weight:bold; color:var(--primary-color); font-size: 0.8em; background: rgba(var(--primary-rgb), 0.1); padding: 2px 6px; border-radius: 4px;">${task.points || (task.difficulty ? task.difficulty * 10 : 10)} Puan</span>
                    <div style="display: flex; gap: 4px;">
                        <button class="note-action-btn edit-task" data-id="${task.id}" title="Düzenle">✏️</button>
                        <button class="note-action-btn delete-task" data-id="${task.id}" title="Sil">🗑️</button>
                    </div>
                </div>
            </div>
        `;
    },

    // Event listener'ları bağla
    bindEvents() {
        // Görev ekleme
        document.getElementById('add-task-btn')?.addEventListener('click', () => {
            this.showAddModal();
        });

        // Görev türü yönetimi
        document.getElementById('manage-types-btn')?.addEventListener('click', () => {
            this.showTypeManager();
        });

        // Filtre butonları
        // Arşiv butonu event delegation kullanarak (render sonrası kaybolmaması için)
        // Eğer zaten event listener varsa onu kaldırıp yenisini eklememiz gerekebilir ama document level'da bir kere eklemek yeterli.
        // Ancak bindEvents her çalıştığında eklenirse duplicate olur. 
        // Tasks.bindEvents() genellikle sadece init veya navigation sırasında çağrılır.
        // Güvenli yöntem: önce click handler'ı temizlemek zor olduğu için, butonun kendisine eklemek yerine parent container'a ekleyip delegate etmek.

        // Bu yüzden tasks-header veya container'a değil, document'e ekleyip kontrol edelim.
        // Veya bindEvents içinde her seferinde ekliyorsak, buton create edildikten sonra eklemeliyiz.
        // Sorun şuydu: render() çağrıldığında buton yeniden yaratılıyor ama bindEvents sadece bir kez çağrılıyor olabilir.
        // Veya updateContent yapıldığında bindEvents çağrılıyor.
        // render() metodu sadece string dönüyor. refresh() metodu document.getElementById('app-content').innerHTML = this.render() yapıp bindEvents çağırıyor mu?
        // App.updateContent() muhtemelen bunu yapıyor.
        // Ancak kodun içinde:
        /*
        document.getElementById('archive-btn')?.addEventListener('click', () => {
            this.isArchiveView = !this.isArchiveView;
            this.selectedFilters.clear(); // Filtreleri temizle
            this.render(); // BU SADECE HTML STRING DÖNER, DOM'u GÜNCELLEMEZ!
            // DOM güncellemesi için:
            // this.refresh() çağrılmalı, o da App üzerinden update yapar.
            
            this.refresh(); 
        });
        */
        // Sorun şuradaydı: 'click' handler içinde 'render()' çağrısı gereksizdi ve sadece return ediyordu.
        // Asıl sorun: this.refresh() çağrıldığında sayfa yenileniyor, ama yeni 'archive-btn' butonuna event listener eklenmiyordu (eğer bindEvents tekrar çağrılmıyorsa).
        // App.js usually calls bindEvents automatically after navigation.
        // But internal refresh might implies re-binding.
        // Let's assume bindEvents IS called on refresh.
        // Just make sure we target the element correctly.

        const archiveBtn = document.getElementById('archive-btn');
        if (archiveBtn) {
            // Eski listenerları temizlemek zor, cloneNode ile temizleyebiliriz ama gerek yok eğer sayfa yenilendiyse.
            archiveBtn.onclick = () => { // addEventListener yerine onclick kullanarak overwrite edelim, duplicate olmasın
                this.isArchiveView = !this.isArchiveView;
                this.selectedFilters.clear();

                // Başlık ve buton metni render ile güncellenecek
                this.refresh();
            };
        }

        // Filtre butonları
        document.querySelectorAll('.tasks-filters > .filter-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const filter = btn.dataset.filter;
                if (filter === 'all') {
                    this.selectedFilters.clear();
                } else {
                    if (this.selectedFilters.has(filter)) {
                        this.selectedFilters.delete(filter);
                    } else {
                        this.selectedFilters.add(filter);
                    }
                }
                this.refresh();
            });
        });

        // Dropdown filtreler
        document.querySelectorAll('.filter-dropdown').forEach(dropdown => {
            const btn = dropdown.querySelector('.filter-btn');
            const menu = dropdown.querySelector('.filter-dropdown-menu');

            // Ana butona tıklama - dropdown aç/kapat veya filtre toggle
            btn.addEventListener('click', (e) => {
                // Eğer sadece ana kategoriye tıklandıysa
                if (e.target === btn || e.target.closest('.filter-btn') === btn) {
                    const filter = btn.dataset.filter;
                    // Shift ile ana kategori toggle
                    if (e.shiftKey) {
                        if (this.selectedFilters.has(filter)) {
                            this.selectedFilters.delete(filter);
                        } else {
                            this.selectedFilters.add(filter);
                        }
                        this.refresh();
                    } else {
                        // Normal tıklama - dropdown toggle
                        const isVisible = menu.style.display !== 'none';
                        // Tüm dropdown'ları kapat
                        document.querySelectorAll('.filter-dropdown-menu').forEach(m => m.style.display = 'none');
                        if (!isVisible) {
                            menu.style.display = 'block';
                        }
                    }
                }
            });

            // Alt kategori butonları
            menu.querySelectorAll('.filter-dropdown-item').forEach(item => {
                item.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const filter = item.dataset.filter;
                    const parts = filter.split(':');
                    const parentType = parts[0];
                    const isSub = parts.length > 1;

                    if (isSub) {
                        // Alt kategori seçildi - parent'ı kaldır
                        if (this.selectedFilters.has(parentType)) {
                            this.selectedFilters.delete(parentType);
                        }
                        // Alt kategoriyi toggle et
                        if (this.selectedFilters.has(filter)) {
                            this.selectedFilters.delete(filter);
                        } else {
                            this.selectedFilters.add(filter);
                        }
                    } else {
                        // Ana kategori (Tümü) seçildi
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
        });

        // Dropdown dışına tıklandığında kapat (sadece bir kez ekle)
        if (!this._documentClickHandler) {
            this._documentClickHandler = (e) => {
                if (!e.target.closest('.filter-dropdown')) {
                    document.querySelectorAll('.filter-dropdown-menu').forEach(m => m.style.display = 'none');
                }
            };
            document.addEventListener('click', this._documentClickHandler);
        }

        this.bindDynamicEvents();
    },

    // Dinamik elementler için listenerlar
    bindDynamicEvents() {
        // Görev checkbox
        document.querySelectorAll('.task-checkbox').forEach(checkbox => {
            checkbox.addEventListener('change', (e) => {
                const isCompleted = e.target.checked;
                const taskId = e.target.dataset.id;
                const task = Storage.getTasks().find(t => t.id === taskId);

                Storage.updateTask(taskId, {
                    completed: isCompleted,
                    completedDate: isCompleted ? new Date().toISOString() : null
                });

                // Görev tamamlandıysa ve tekrarlayan görevse, bir sonraki görev oluştur
                if (isCompleted && task && task.recurrence && task.recurrence !== 'none') {
                    this.createNextRecurrence(task);
                }

                // Görev tamamlandıysa streak'i kontrol et ve güncelle
                if (isCompleted) {
                    Widgets.checkAndUpdateStreak();
                }
                this.refresh();
            });
        });

        // Alt görev checkbox
        document.querySelectorAll('.subtask-checkbox').forEach(checkbox => {
            checkbox.addEventListener('change', (e) => {
                const taskId = e.target.dataset.taskId;
                const index = parseInt(e.target.dataset.index);
                const task = Storage.getTasks().find(t => t.id === taskId);

                if (task && task.subtasks) {
                    task.subtasks[index].completed = e.target.checked;
                    Storage.updateTask(taskId, { subtasks: task.subtasks });
                    this.refresh();
                }
            });
        });

        // Düzenle butonları
        document.querySelectorAll('.edit-task').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.showEditModal(btn.dataset.id);
            });
        });

        // Sil butonları
        document.querySelectorAll('.delete-task').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const taskId = btn.dataset.id;
                App.showConfirm('Bu görevi silmek istediğinize emin misiniz?', () => {
                    Storage.deleteTask(taskId);
                    App.showToast('Görev silindi', 'success');
                    this.refresh();
                });
            });
        });
    },

    // Alt kategori HTML'i oluştur
    renderSubcategoryItem(sub, typeIndex, subIndex) {
        return `
            <div class="subcategory-item" data-type-index="${typeIndex}" data-sub-index="${subIndex}"
                 style="display: flex; align-items: center; gap: 8px; padding: 8px; background: var(--bg-secondary); border-radius: 6px; margin-bottom: 4px; margin-left: 24px;">
                <input type="text" class="form-input sub-value" value="${sub.value}" style="flex: 1; font-size: 0.85rem;" placeholder="Değer">
                <input type="text" class="form-input sub-label" value="${sub.label}" style="flex: 1; font-size: 0.85rem;" placeholder="Etiket">
                <button class="btn btn-secondary delete-sub" style="padding: 4px 8px; font-size: 0.8rem;">🗑️</button>
            </div>
        `;
    },

    // Görev türü yönetimi modalı
    showTypeManager() {
        const types = this.getTaskTypes();
        const modalBody = document.getElementById('modal-body');

        modalBody.innerHTML = `
            <div class="form-group">
                <p style="color: var(--text-secondary); margin-bottom: 16px;">Her tür için değer (küçük harf, boşluksuz), etiket ve emoji girin. Alt kategoriler eklemek için + butonuna tıklayın.</p>
                <div style="display: flex; gap: 8px; margin-bottom: 16px;">
                    <input type="text" class="form-input" id="new-type-value" placeholder="Değer (ör: shopping)" style="flex: 1;">
                    <input type="text" class="form-input" id="new-type-label" placeholder="Etiket (ör: Alışveriş)" style="flex: 1;">
                    <input type="text" class="form-input" id="new-type-icon" placeholder="Emoji" style="width: 60px;">
                    <button class="btn btn-success" id="add-type-btn">➕</button>
                </div>
            </div>

            <div class="types-list" id="types-list">
                ${types.map((type, i) => `
                    <div class="type-item-wrapper" data-index="${i}">
                        <div class="type-item" style="display: flex; align-items: center; gap: 8px; padding: 12px; background: var(--bg-tertiary); border-radius: 8px; margin-bottom: 4px;">
                            <input type="text" class="form-input type-value" value="${type.value}" style="flex: 1;" placeholder="Değer">
                            <input type="text" class="form-input type-label" value="${type.label}" style="flex: 1;" placeholder="Etiket">
                            <input type="text" class="form-input type-icon" value="${type.icon}" style="width: 60px;" placeholder="Emoji">
                            <button class="btn btn-secondary add-subcategory" data-index="${i}" style="padding: 8px;" title="Alt kategori ekle">📁+</button>
                            <button class="btn btn-secondary delete-type" data-index="${i}" style="padding: 8px;">🗑️</button>
                        </div>
                        <div class="subcategories-container" data-parent="${i}">
                            ${(type.subcategories || []).map((sub, si) => this.renderSubcategoryItem(sub, i, si)).join('')}
                        </div>
                    </div>
                `).join('')}
            </div>

            <div class="form-group" style="margin-top: 16px;">
                <button class="btn btn-secondary" id="reset-types-btn" style="width: 100%;">
                    🔄 Varsayılana Sıfırla
                </button>
            </div>
        `;

        document.getElementById('modal-title').textContent = 'Görev Türlerini Yönet';
        document.getElementById('modal-footer').style.display = 'flex';
        document.getElementById('modal-confirm').textContent = 'Kaydet';

        App.showModal();

        // Alt kategori ekleme helper
        const addSubcategoryToType = (typeIndex) => {
            const container = document.querySelector(`.subcategories-container[data-parent="${typeIndex}"]`);
            if (!container) return;

            const subIndex = container.children.length;
            const div = document.createElement('div');
            div.className = 'subcategory-item';
            div.dataset.typeIndex = typeIndex;
            div.dataset.subIndex = subIndex;
            div.style.cssText = 'display: flex; align-items: center; gap: 8px; padding: 8px; background: var(--bg-secondary); border-radius: 6px; margin-bottom: 4px; margin-left: 24px;';
            div.innerHTML = `
                <input type="text" class="form-input sub-value" value="" style="flex: 1; font-size: 0.85rem;" placeholder="Değer">
                <input type="text" class="form-input sub-label" value="" style="flex: 1; font-size: 0.85rem;" placeholder="Etiket">
                <button class="btn btn-secondary delete-sub" style="padding: 4px 8px; font-size: 0.8rem;">🗑️</button>
            `;
            div.querySelector('.delete-sub').addEventListener('click', () => div.remove());
            container.appendChild(div);
        };

        // Yeni tür ekleme
        document.getElementById('add-type-btn').addEventListener('click', () => {
            const value = document.getElementById('new-type-value').value.trim().toLowerCase().replace(/\s+/g, '_');
            const label = document.getElementById('new-type-label').value.trim();
            const icon = document.getElementById('new-type-icon').value.trim() || '📌';

            if (value && label) {
                const container = document.getElementById('types-list');
                const index = container.children.length;
                const wrapper = document.createElement('div');
                wrapper.className = 'type-item-wrapper';
                wrapper.dataset.index = index;
                wrapper.innerHTML = `
                    <div class="type-item" style="display: flex; align-items: center; gap: 8px; padding: 12px; background: var(--bg-tertiary); border-radius: 8px; margin-bottom: 4px;">
                        <input type="text" class="form-input type-value" value="${value}" style="flex: 1;" placeholder="Değer">
                        <input type="text" class="form-input type-label" value="${this.escapeHtml(label)}" style="flex: 1;" placeholder="Etiket">
                        <input type="text" class="form-input type-icon" value="${icon}" style="width: 60px;" placeholder="Emoji">
                        <button class="btn btn-secondary add-subcategory" data-index="${index}" style="padding: 8px;" title="Alt kategori ekle">📁+</button>
                        <button class="btn btn-secondary delete-type" style="padding: 8px;">🗑️</button>
                    </div>
                    <div class="subcategories-container" data-parent="${index}"></div>
                `;
                wrapper.querySelector('.delete-type').addEventListener('click', () => wrapper.remove());
                wrapper.querySelector('.add-subcategory').addEventListener('click', () => addSubcategoryToType(index));
                container.appendChild(wrapper);

                document.getElementById('new-type-value').value = '';
                document.getElementById('new-type-label').value = '';
                document.getElementById('new-type-icon').value = '';
            }
        });

        // Alt kategori ekleme butonları
        document.querySelectorAll('.add-subcategory').forEach(btn => {
            btn.addEventListener('click', () => {
                addSubcategoryToType(btn.dataset.index);
            });
        });

        // Silme butonları (tür)
        document.querySelectorAll('.delete-type').forEach(btn => {
            btn.addEventListener('click', () => {
                App.showConfirm('Bu türü silmek istediğinize emin misiniz?', () => {
                    btn.closest('.type-item-wrapper').remove();
                });
            });
        });

        // Silme butonları (alt kategori)
        document.querySelectorAll('.delete-sub').forEach(btn => {
            btn.addEventListener('click', () => btn.closest('.subcategory-item').remove());
        });

        // Sıfırlama
        document.getElementById('reset-types-btn').addEventListener('click', () => {
            App.showConfirm('Görev türlerini varsayılana sıfırlamak istediğinize emin misiniz?', () => {
                this.saveTaskTypes(null);
                App.hideModal();
                App.navigateTo('tasks');
                App.showToast('Görev türleri sıfırlandı', 'success');
            });
        });

        // Kaydet
        this.setModalConfirmHandler(() => {
            const newTypes = [];
            document.querySelectorAll('.type-item-wrapper').forEach(wrapper => {
                const typeItem = wrapper.querySelector('.type-item');
                const value = typeItem.querySelector('.type-value').value.trim().toLowerCase().replace(/\s+/g, '_');
                const label = typeItem.querySelector('.type-label').value.trim();
                const icon = typeItem.querySelector('.type-icon').value.trim() || '📌';

                // Alt kategorileri topla
                const subcategories = [];
                wrapper.querySelectorAll('.subcategory-item').forEach(subItem => {
                    const subValue = subItem.querySelector('.sub-value').value.trim().toLowerCase().replace(/\s+/g, '_');
                    const subLabel = subItem.querySelector('.sub-label').value.trim();
                    if (subValue && subLabel) {
                        subcategories.push({ value: subValue, label: subLabel });
                    }
                });

                if (value && label) {
                    newTypes.push({ value, label, icon, subcategories });
                }
            });

            if (newTypes.length > 0) {
                this.saveTaskTypes(newTypes);
                App.hideModal();
                App.navigateTo('tasks');
                App.showToast('Görev türleri kaydedildi', 'success');
            } else {
                App.showToast('En az bir görev türü olmalı', 'error');
            }
        });
    },

    // Görev ekleme modalı
    showAddModal(presetDate = null) {
        const modalBody = document.getElementById('modal-body');
        const today = presetDate || new Date().toISOString().split('T')[0];

        const taskTypesWithSubs = this.taskTypes;
        modalBody.innerHTML = `
            <div class="form-group">
                <label class="form-label">Görev Türü</label>
                <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                    ${taskTypesWithSubs.map((type, i) => `
                        <label class="form-checkbox" style="background: var(--bg-tertiary); padding: 8px 12px; border-radius: 8px; cursor: pointer;">
                            <input type="radio" name="task-type" value="${type.value}" ${i === 0 ? 'checked' : ''} data-has-subs="${(type.subcategories?.length || 0) > 0}">
                            <span>${type.icon} ${type.label}</span>
                        </label>
                    `).join('')}
                </div>
            </div>

            <div class="form-group" id="subcategory-group" style="display: none;">
                <label class="form-label">Alt Kategori</label>
                <select class="form-input" id="task-subcategory">
                    <option value="">-- Seçiniz --</option>
                </select>
            </div>

            <div class="form-group">
                <label class="form-label">Başlık *</label>
                <input type="text" class="form-input" id="task-title" placeholder="Görev başlığı">
            </div>
            
            <div class="form-group">
                <label class="form-label">İçerik</label>
                <textarea class="form-textarea" id="task-content" placeholder="Görev detayları..."></textarea>
            </div>
            
            <div class="form-group">
                <label class="form-checkbox">
                    <input type="checkbox" id="task-all-day">
                    <span>Tüm gün</span>
                </label>
            </div>
            
            <div class="form-row" id="time-inputs">
                <div class="form-group">
                    <label class="form-label">Başlangıç Tarihi</label>
                    <input type="date" class="form-input" id="task-start-date" value="${today}">
                </div>
                <div class="form-group" id="start-time-group">
                    <label class="form-label">Saat</label>
                    <input type="time" class="form-input" id="task-start-time" value="09:00">
                </div>
            </div>
            
            <div class="form-group">
                <label class="form-checkbox">
                    <input type="checkbox" id="task-has-end">
                    <span>Bitiş tarihi ekle</span>
                </label>
            </div>
            
            <div class="form-row" id="end-time-inputs" style="display: none;">
                <div class="form-group">
                    <label class="form-label">Bitiş Tarihi</label>
                    <input type="date" class="form-input" id="task-end-date">
                </div>
                <div class="form-group" id="end-time-group">
                    <label class="form-label">Saat</label>
                    <input type="time" class="form-input" id="task-end-time" value="18:00">
                </div>
            </div>
            
            <div class="form-group">
                <label class="form-label" style="display: flex; justify-content: space-between;">
                    <span>Zorluk Seviyesi</span>
                    <span id="difficulty-value-display" style="color: var(--primary-color); font-weight: bold;">1 (10 Puan)</span>
                </label>
                <input type="range" class="form-range" id="task-difficulty" min="1" max="10" value="1" step="1" style="width: 100%;">
                <div style="display: flex; justify-content: space-between; font-size: 0.8rem; color: var(--text-muted); margin-top: 4px;">
                    <span>Kolay</span>
                    <span>Zor</span>
                </div>
            </div>

            <div class="form-group">
                <label class="form-label">Alt Görevler</label>
                <div id="subtasks-container"></div>
                <button type="button" class="btn btn-secondary" id="add-subtask" style="width: 100%; margin-top: 8px;">
                    ➕ Alt Görev Ekle
                </button>
            </div>

            <div class="form-group">
                <label class="form-label">Tekrarlama</label>
                <select class="form-input" id="task-recurrence">
                    <option value="none">Tekrar etme</option>
                    <option value="daily">Günlük</option>
                    <option value="weekdays">Hafta içi (Pzt-Cum)</option>
                    <option value="weekly">Haftalık</option>
                    <option value="custom">Belirli günler</option>
                </select>
            </div>

            <div class="form-group" id="recurrence-days-group" style="display: none;">
                <label class="form-label">Günler</label>
                <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                    <label class="form-checkbox" style="background: var(--bg-tertiary); padding: 8px 12px; border-radius: 8px; cursor: pointer;">
                        <input type="checkbox" name="recurrence-day" value="1"> <span>Pzt</span>
                    </label>
                    <label class="form-checkbox" style="background: var(--bg-tertiary); padding: 8px 12px; border-radius: 8px; cursor: pointer;">
                        <input type="checkbox" name="recurrence-day" value="2"> <span>Sal</span>
                    </label>
                    <label class="form-checkbox" style="background: var(--bg-tertiary); padding: 8px 12px; border-radius: 8px; cursor: pointer;">
                        <input type="checkbox" name="recurrence-day" value="3"> <span>Çar</span>
                    </label>
                    <label class="form-checkbox" style="background: var(--bg-tertiary); padding: 8px 12px; border-radius: 8px; cursor: pointer;">
                        <input type="checkbox" name="recurrence-day" value="4"> <span>Per</span>
                    </label>
                    <label class="form-checkbox" style="background: var(--bg-tertiary); padding: 8px 12px; border-radius: 8px; cursor: pointer;">
                        <input type="checkbox" name="recurrence-day" value="5"> <span>Cum</span>
                    </label>
                    <label class="form-checkbox" style="background: var(--bg-tertiary); padding: 8px 12px; border-radius: 8px; cursor: pointer;">
                        <input type="checkbox" name="recurrence-day" value="6"> <span>Cmt</span>
                    </label>
                    <label class="form-checkbox" style="background: var(--bg-tertiary); padding: 8px 12px; border-radius: 8px; cursor: pointer;">
                        <input type="checkbox" name="recurrence-day" value="0"> <span>Paz</span>
                    </label>
                </div>
            </div>
        `;

        document.getElementById('modal-title').textContent = 'Yeni Görev Ekle';
        document.getElementById('modal-footer').style.display = 'flex';
        document.getElementById('modal-confirm').textContent = 'Kaydet';

        // Tür değiştiğinde alt kategori listesini güncelle
        const updateSubcategoryOptions = () => {
            const selectedType = document.querySelector('input[name="task-type"]:checked')?.value;
            const typeObj = taskTypesWithSubs.find(t => t.value === selectedType);
            const subGroup = document.getElementById('subcategory-group');
            const subSelect = document.getElementById('task-subcategory');

            if (typeObj?.subcategories?.length > 0) {
                subSelect.innerHTML = '<option value="">-- Seçiniz --</option>' +
                    typeObj.subcategories.map(s => `<option value="${s.value}">${s.label}</option>`).join('');
                subGroup.style.display = 'block';
            } else {
                subGroup.style.display = 'none';
                subSelect.innerHTML = '<option value="">-- Seçiniz --</option>';
            }
        };

        document.querySelectorAll('input[name="task-type"]').forEach(radio => {
            radio.addEventListener('change', updateSubcategoryOptions);
        });

        // İlk yüklemede kontrol et
        updateSubcategoryOptions();

        // Tüm gün checkbox'ı
        document.getElementById('task-all-day').addEventListener('change', (e) => {
            document.getElementById('start-time-group').style.display = e.target.checked ? 'none' : 'block';
            document.getElementById('end-time-group').style.display = e.target.checked ? 'none' : 'block';
        });

        // Bitiş tarihi checkbox'ı
        document.getElementById('task-has-end').addEventListener('change', (e) => {
            document.getElementById('end-time-inputs').style.display = e.target.checked ? 'flex' : 'none';
        });

        // Alt görev ekleme
        document.getElementById('add-subtask').addEventListener('click', () => {
            this.addSubtaskInput();
        });

        // Tekrarlama seçimi
        document.getElementById('task-recurrence').addEventListener('change', (e) => {
            document.getElementById('recurrence-days-group').style.display =
                e.target.value === 'custom' ? 'block' : 'none';
        });

        // Zorluk slider'ı değişim dinleyicisi
        document.getElementById('task-difficulty').addEventListener('input', (e) => {
            const value = e.target.value;
            const points = value * 10;
            document.getElementById('difficulty-value-display').textContent = `${value} (${points} Puan)`;
        });

        // Kaydet
        this.setModalConfirmHandler(() => {
            this.saveTask();
        });

        App.showModal();
    },

    // Alt görev input'u ekle
    addSubtaskInput() {
        const container = document.getElementById('subtasks-container');
        const div = document.createElement('div');
        div.className = 'subtask-item-wrapper';
        div.dataset.originalIndex = '-1'; // Yeni eklenen
        div.style.cssText = 'display: flex; gap: 8px; margin-bottom: 8px;';
        div.innerHTML = `
            <input type="text" class="form-input subtask-item-input" placeholder="Alt görev" data-completed="false">
            <button type="button" class="btn btn-secondary remove-subtask" style="padding: 8px;">🗑️</button>
        `;

        div.querySelector('.remove-subtask').addEventListener('click', () => {
            div.remove();
        });

        container.appendChild(div);
    },

    // Görevi kaydet (This function is now redundant as its logic was moved to setModalConfirmHandler in showAddModal)
    // It's kept here for now, but its call in showAddModal was replaced.
    saveTask() {
        const title = document.getElementById('task-title').value.trim();

        if (!title) {
            App.showToast('Başlık gerekli', 'error');
            return;
        }

        const type = document.querySelector('input[name="task-type"]:checked')?.value || 'other';
        const subcategory = document.getElementById('task-subcategory')?.value || '';
        const allDay = document.getElementById('task-all-day').checked;
        const hasEnd = document.getElementById('task-has-end').checked;

        const difficulty = parseInt(document.getElementById('task-difficulty').value) || 1;
        const task = {
            title,
            content: document.getElementById('task-content').value.trim(),
            type,
            subcategory,
            allDay,
            completed: false,
            subtasks: [],
            difficulty,
            points: difficulty * 10
        };

        // Başlangıç tarihi
        const startDate = document.getElementById('task-start-date').value;
        const startTime = document.getElementById('task-start-time').value || '00:00';
        if (startDate) {
            task.startDate = allDay ? `${startDate}T00:00:00` : `${startDate}T${startTime}:00`;
        }

        // Bitiş tarihi
        if (hasEnd) {
            const endDate = document.getElementById('task-end-date').value;
            const endTime = document.getElementById('task-end-time').value || '23:59';
            if (endDate) {
                task.endDate = allDay ? `${endDate}T23:59:00` : `${endDate}T${endTime}:00`;
            }
        }

        // Alt görevler
        document.querySelectorAll('.subtask-item-input').forEach(input => {
            const text = input.value.trim();
            if (text) {
                task.subtasks.push({ text, completed: false });
            }
        });

        // Tekrarlama
        const recurrence = document.getElementById('task-recurrence').value;
        task.recurrence = recurrence;
        if (recurrence === 'custom') {
            task.recurrenceDays = [];
            document.querySelectorAll('input[name="recurrence-day"]:checked').forEach(cb => {
                task.recurrenceDays.push(parseInt(cb.value));
            });
        }

        Storage.addTask(task);
        App.showToast('Görev eklendi', 'success');
        App.hideModal();
        this.refresh();
    },

    // Düzenleme modalı
    showEditModal(taskId) {
        const task = Storage.getTasks().find(t => t.id === taskId);
        if (!task) return;

        const modalBody = document.getElementById('modal-body');
        const taskTypesWithSubs = this.taskTypes;

        modalBody.innerHTML = `
            <div class="form-group">
                <label class="form-label">Görev Türü</label>
                <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                    ${taskTypesWithSubs.map(type => `
                        <label class="form-checkbox" style="background: var(--bg-tertiary); padding: 8px 12px; border-radius: 8px; cursor: pointer;">
                            <input type="radio" name="task-type" value="${type.value}" ${task.type === type.value ? 'checked' : ''}>
                            <span>${type.icon} ${type.label}</span>
                        </label>
                    `).join('')}
                </div>
            </div>

            <div class="form-group" id="subcategory-group" style="display: none;">
                <label class="form-label">Alt Kategori</label>
                <select class="form-input" id="task-subcategory">
                    <option value="">-- Seçiniz --</option>
                </select>
            </div>

            <div class="form-group">
                <label class="form-label">Başlık *</label>
                <input type="text" class="form-input" id="task-title" value="${this.escapeHtml(task.title)}">
            </div>
            
            <div class="form-group">
                <label class="form-label">İçerik</label>
                <textarea class="form-textarea" id="task-content">${this.escapeHtml(task.content || '')}</textarea>
            </div>
            
            <div class="form-group">
                <label class="form-checkbox">
                    <input type="checkbox" id="task-completed" ${task.completed ? 'checked' : ''}>
                    <span>Tamamlandı</span>
                </label>
            </div>
            
            <div class="form-group">
                <label class="form-checkbox">
                    <input type="checkbox" id="task-all-day" ${task.allDay ? 'checked' : ''}>
                    <span>Tüm gün</span>
                </label>
            </div>
            
            <div class="form-row">
                <div class="form-group">
                    <label class="form-label">Başlangıç Tarihi</label>
                    <input type="date" class="form-input" id="task-start-date" 
                        value="${task.startDate ? task.startDate.split('T')[0] : ''}">
                </div>
                <div class="form-group" id="start-time-group" ${task.allDay ? 'style="display: none;"' : ''}>
                    <label class="form-label">Saat</label>
                    <input type="time" class="form-input" id="task-start-time"
                        value="${task.startDate ? task.startDate.split('T')[1]?.substring(0, 5) : '09:00'}">
                </div>
            </div>
            
            <div class="form-group">
                <label class="form-checkbox">
                    <input type="checkbox" id="task-has-end" ${task.endDate ? 'checked' : ''}>
                    <span>Bitiş tarihi</span>
                </label>
            </div>
            
            <div class="form-row" id="end-time-inputs" ${task.endDate ? '' : 'style="display: none;"'}>
                <div class="form-group">
                    <label class="form-label">Bitiş Tarihi</label>
                    <input type="date" class="form-input" id="task-end-date"
                        value="${task.endDate ? task.endDate.split('T')[0] : ''}">
                </div>
                <div class="form-group" id="end-time-group" ${task.allDay ? 'style="display: none;"' : ''}>
                    <label class="form-label">Saat</label>
                    <input type="time" class="form-input" id="task-end-time"
                        value="${task.endDate ? task.endDate.split('T')[1]?.substring(0, 5) : '18:00'}">
                </div>
            </div>
            
            <div class="form-group">
                <label class="form-label" style="display: flex; justify-content: space-between;">
                    <span>Zorluk Seviyesi</span>
                    <span id="difficulty-value-display" style="color: var(--primary-color); font-weight: bold;">${task.difficulty || 1} (${(task.difficulty || 1) * 10} Puan)</span>
                </label>
                <input type="range" class="form-range" id="task-difficulty" min="1" max="10" value="${task.difficulty || 1}" step="1" style="width: 100%;">
                <div style="display: flex; justify-content: space-between; font-size: 0.8rem; color: var(--text-muted); margin-top: 4px;">
                    <span>Kolay</span>
                    <span>Zor</span>
                </div>
            </div>

            <div class="form-group">
                <label class="form-label">Alt Görevler</label>
                <div id="subtasks-container">
                    ${(task.subtasks || []).map((st, index) => `
                        <div class="subtask-item-wrapper" data-original-index="${index}" style="display: flex; gap: 8px; margin-bottom: 8px;">
                            <input type="text" class="form-input subtask-item-input" value="${this.escapeHtml(st.text)}" data-completed="${st.completed}">
                            <button type="button" class="btn btn-secondary remove-subtask" style="padding: 8px;">🗑️</button>
                        </div>
                    `).join('')}
                </div>
                <button type="button" class="btn btn-secondary" id="add-subtask" style="width: 100%; margin-top: 8px;">
                    ➕ Alt Görev Ekle
                </button>
            </div>

            <div class="form-group">
                <label class="form-label">Tekrarlama</label>
                <select class="form-input" id="task-recurrence">
                    <option value="none" ${!task.recurrence || task.recurrence === 'none' ? 'selected' : ''}>Tekrar etme</option>
                    <option value="daily" ${task.recurrence === 'daily' ? 'selected' : ''}>Günlük</option>
                    <option value="weekdays" ${task.recurrence === 'weekdays' ? 'selected' : ''}>Hafta içi (Pzt-Cum)</option>
                    <option value="weekly" ${task.recurrence === 'weekly' ? 'selected' : ''}>Haftalık</option>
                    <option value="custom" ${task.recurrence === 'custom' ? 'selected' : ''}>Belirli günler</option>
                </select>
            </div>

            <div class="form-group" id="recurrence-days-group" style="display: ${task.recurrence === 'custom' ? 'block' : 'none'};">
                <label class="form-label">Günler</label>
                <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                    <label class="form-checkbox" style="background: var(--bg-tertiary); padding: 8px 12px; border-radius: 8px; cursor: pointer;">
                        <input type="checkbox" name="recurrence-day" value="1" ${task.recurrenceDays?.includes(1) ? 'checked' : ''}> <span>Pzt</span>
                    </label>
                    <label class="form-checkbox" style="background: var(--bg-tertiary); padding: 8px 12px; border-radius: 8px; cursor: pointer;">
                        <input type="checkbox" name="recurrence-day" value="2" ${task.recurrenceDays?.includes(2) ? 'checked' : ''}> <span>Sal</span>
                    </label>
                    <label class="form-checkbox" style="background: var(--bg-tertiary); padding: 8px 12px; border-radius: 8px; cursor: pointer;">
                        <input type="checkbox" name="recurrence-day" value="3" ${task.recurrenceDays?.includes(3) ? 'checked' : ''}> <span>Çar</span>
                    </label>
                    <label class="form-checkbox" style="background: var(--bg-tertiary); padding: 8px 12px; border-radius: 8px; cursor: pointer;">
                        <input type="checkbox" name="recurrence-day" value="4" ${task.recurrenceDays?.includes(4) ? 'checked' : ''}> <span>Per</span>
                    </label>
                    <label class="form-checkbox" style="background: var(--bg-tertiary); padding: 8px 12px; border-radius: 8px; cursor: pointer;">
                        <input type="checkbox" name="recurrence-day" value="5" ${task.recurrenceDays?.includes(5) ? 'checked' : ''}> <span>Cum</span>
                    </label>
                    <label class="form-checkbox" style="background: var(--bg-tertiary); padding: 8px 12px; border-radius: 8px; cursor: pointer;">
                        <input type="checkbox" name="recurrence-day" value="6" ${task.recurrenceDays?.includes(6) ? 'checked' : ''}> <span>Cmt</span>
                    </label>
                    <label class="form-checkbox" style="background: var(--bg-tertiary); padding: 8px 12px; border-radius: 8px; cursor: pointer;">
                        <input type="checkbox" name="recurrence-day" value="0" ${task.recurrenceDays?.includes(0) ? 'checked' : ''}> <span>Paz</span>
                    </label>
                </div>
            </div>
        `;

        document.getElementById('modal-title').textContent = 'Görevi Düzenle';
        document.getElementById('modal-footer').style.display = 'flex';
        document.getElementById('modal-confirm').textContent = 'Güncelle';

        // Tür değiştiğinde alt kategori listesini güncelle
        const updateSubcategoryOptions = (preserveValue = null) => {
            const selectedType = document.querySelector('input[name="task-type"]:checked')?.value;
            const typeObj = taskTypesWithSubs.find(t => t.value === selectedType);
            const subGroup = document.getElementById('subcategory-group');
            const subSelect = document.getElementById('task-subcategory');

            if (typeObj?.subcategories?.length > 0) {
                subSelect.innerHTML = '<option value="">-- Seçiniz --</option>' +
                    typeObj.subcategories.map(s => `<option value="${s.value}">${s.label}</option>`).join('');
                subGroup.style.display = 'block';
                if (preserveValue) {
                    subSelect.value = preserveValue;
                }
            } else {
                subGroup.style.display = 'none';
                subSelect.innerHTML = '<option value="">-- Seçiniz --</option>';
            }
        };

        document.querySelectorAll('input[name="task-type"]').forEach(radio => {
            radio.addEventListener('change', () => updateSubcategoryOptions());
        });

        // İlk yüklemede mevcut alt kategoriyi seç
        updateSubcategoryOptions(task.subcategory || '');

        // Event listeners
        document.getElementById('task-all-day').addEventListener('change', (e) => {
            document.getElementById('start-time-group').style.display = e.target.checked ? 'none' : 'block';
            document.getElementById('end-time-group').style.display = e.target.checked ? 'none' : 'block';
        });

        document.getElementById('task-has-end').addEventListener('change', (e) => {
            document.getElementById('end-time-inputs').style.display = e.target.checked ? 'flex' : 'none';
        });

        document.querySelectorAll('.remove-subtask').forEach(btn => {
            btn.addEventListener('click', () => btn.parentElement.remove());
        });

        document.getElementById('add-subtask').addEventListener('click', () => {
            this.addSubtaskInput();
        });

        // Tekrarlama seçimi
        document.getElementById('task-recurrence').addEventListener('change', (e) => {
            document.getElementById('recurrence-days-group').style.display =
                e.target.value === 'custom' ? 'block' : 'none';
        });

        // Zorluk slider'ı değişim dinleyicisi
        document.getElementById('task-difficulty').addEventListener('input', (e) => {
            const value = e.target.value;
            const points = value * 10;
            document.getElementById('difficulty-value-display').textContent = `${value} (${points} Puan)`;
        });

        this.setModalConfirmHandler(() => {
            this.updateTask(taskId);
        });

        App.showModal();
    },

    // Görevi güncelle
    updateTask(taskId) {
        const title = document.getElementById('task-title').value.trim();

        if (!title) {
            App.showToast('Başlık gerekli', 'error');
            return;
        }

        const type = document.querySelector('input[name="task-type"]:checked')?.value || 'other';
        const subcategory = document.getElementById('task-subcategory')?.value || '';
        const allDay = document.getElementById('task-all-day').checked;
        const hasEnd = document.getElementById('task-has-end').checked;
        const difficulty = parseInt(document.getElementById('task-difficulty').value) || 1;

        const updates = {
            title,
            content: document.getElementById('task-content').value.trim(),
            type,
            subcategory,
            allDay,
            completed: document.getElementById('task-completed').checked,
            subtasks: [],
            difficulty,
            points: difficulty * 10
        };

        // Başlangıç tarihi
        const startDate = document.getElementById('task-start-date').value;
        const startTime = document.getElementById('task-start-time').value || '00:00';
        if (startDate) {
            updates.startDate = allDay ? `${startDate}T00:00:00` : `${startDate}T${startTime}:00`;
        } else {
            updates.startDate = null;
        }

        // Bitiş tarihi
        if (hasEnd) {
            const endDate = document.getElementById('task-end-date').value;
            const endTime = document.getElementById('task-end-time').value || '23:59';
            if (endDate) {
                updates.endDate = allDay ? `${endDate}T23:59:00` : `${endDate}T${endTime}:00`;
            }
        } else {
            updates.endDate = null;
        }

        // Alt görevler - mevcut tamamlanma durumlarını koru
        document.querySelectorAll('.subtask-item-input').forEach((input) => {
            const text = input.value.trim();
            if (text) {
                // data-completed attribute'ından durumu al
                const completed = input.dataset.completed === 'true';
                updates.subtasks.push({ text, completed });
            }
        });

        // Tekrarlama
        const recurrence = document.getElementById('task-recurrence').value;
        updates.recurrence = recurrence;
        if (recurrence === 'custom') {
            updates.recurrenceDays = [];
            document.querySelectorAll('input[name="recurrence-day"]:checked').forEach(cb => {
                updates.recurrenceDays.push(parseInt(cb.value));
            });
        } else {
            updates.recurrenceDays = null;
        }

        Storage.updateTask(taskId, updates);
        App.showToast('Görev güncellendi', 'success');
        App.hideModal();
        this.refresh();
    },

    // Sayfayı yenile
    refresh() {
        const container = document.querySelector('.tasks-boxes');
        if (container) {
            if (this.isArchiveView) {
                container.innerHTML = this.renderArchiveBoxes();
            } else {
                const categorized = this.categorizeTasksByTime();
                container.innerHTML = `
                    ${this.renderTaskBox('today', '📌 Bugün', categorized.today)}
                    ${this.renderTaskBox('week', '📆 Bu Hafta', categorized.week)}
                    ${this.renderTaskBox('month', '📅 Bu Ay', categorized.month)}
                    ${this.renderTaskBox('year', '📊 Bu Yıl', categorized.year)}
                    ${this.renderTaskBox('timeless', '⏳ Zamansız', categorized.timeless)}
                `;
            }
            this.bindDynamicEvents();
        }

        // Başlık ve buton metnini güncelle
        const title = document.querySelector('.tasks-title');
        if (title) {
            title.textContent = this.isArchiveView ? '📦 Arşiv' : '✅ Görevler';
        }
        const archiveBtn = document.getElementById('archive-btn');
        if (archiveBtn) {
            archiveBtn.textContent = this.isArchiveView ? '📝 Aktif Görevler' : '📦 Arşiv';
            archiveBtn.className = this.isArchiveView ? 'btn btn-primary' : 'btn btn-secondary';
        }

        // Filtre butonlarındaki "Tümü" metnini güncelle
        const allFilterBtn = document.querySelector('.filter-btn[data-filter="all"]');
        if (allFilterBtn) {
            allFilterBtn.textContent = this.isArchiveView ? 'Arşiv Tümü' : 'Tümü';
        }

        // Filtre butonlarını güncelle
        document.querySelectorAll('.tasks-filters .filter-btn').forEach(btn => {
            const filter = btn.dataset.filter;
            const isActive = filter === 'all'
                ? this.selectedFilters.size === 0
                : this.selectedFilters.has(filter);

            btn.classList.toggle('active', isActive);

            if (filter !== 'all') {
                const lastChild = btn.lastElementChild;
                const hasCheckmark = lastChild && lastChild.tagName === 'SPAN' && lastChild.textContent === '✓';

                if (isActive && !hasCheckmark) {
                    const span = document.createElement('span');
                    span.style.marginLeft = '4px';
                    span.textContent = '✓';
                    btn.appendChild(span);
                } else if (!isActive && hasCheckmark) {
                    lastChild.remove();
                }
            }
        });

        // Dropdown item'ları güncelle
        document.querySelectorAll('.filter-dropdown').forEach(dropdown => {
            const typeValue = dropdown.dataset.type;
            const isTypeSelected = Array.from(this.selectedFilters).some(f => f === typeValue || f.startsWith(typeValue + ':'));

            // Dropdown buton aktif durumu
            const dropdownBtn = dropdown.querySelector('.filter-btn');
            if (dropdownBtn) {
                dropdownBtn.classList.toggle('active', isTypeSelected);

                // Dropdown buton checkmark güncelle
                let btnCheckmark = Array.from(dropdownBtn.children).find(c => c.textContent === '✓');
                const arrow = dropdownBtn.querySelector('.dropdown-arrow');
                if (this.selectedFilters.has(typeValue) && !btnCheckmark) {
                    const span = document.createElement('span');
                    span.style.marginLeft = '4px';
                    span.textContent = '✓';
                    if (arrow) {
                        dropdownBtn.insertBefore(span, arrow);
                    } else {
                        dropdownBtn.appendChild(span);
                    }
                } else if (!this.selectedFilters.has(typeValue) && btnCheckmark) {
                    btnCheckmark.remove();
                }
            }

            // Alt kategori item'ları güncelle
            dropdown.querySelectorAll('.filter-dropdown-item').forEach(item => {
                const filter = item.dataset.filter;
                const isActive = this.selectedFilters.has(filter);
                item.classList.toggle('active', isActive);

                // Checkmark güncelle
                let checkmark = Array.from(item.children).find(c => c.textContent === '✓');
                if (isActive && !checkmark) {
                    const span = document.createElement('span');
                    span.style.marginLeft = '4px';
                    span.textContent = '✓';
                    item.appendChild(span);
                } else if (!isActive && checkmark) {
                    checkmark.remove();
                }
            });
        });
    },

    formatDateTime(dateStr) {
        if (!dateStr) return '';
        const date = new Date(dateStr);
        return date.toLocaleString('tr-TR', {
            day: 'numeric',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit'
        });
    },

    escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    },

    // Geçmiş günlerin görevlerini otomatik arşivle
    autoArchivePastDays() {
        const tasks = Storage.getTasks();
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        // Görevleri tarihe göre grupla
        const tasksByDate = {};
        tasks.forEach(task => {
            if (!task.startDate) return;
            const taskDateStr = task.startDate.split('T')[0];
            const taskDate = new Date(taskDateStr);
            taskDate.setHours(0, 0, 0, 0);

            // Sadece bugünden önceki görevler
            if (taskDate < today) {
                if (!tasksByDate[taskDateStr]) {
                    tasksByDate[taskDateStr] = [];
                }
                tasksByDate[taskDateStr].push(task);
            }
        });

        // Her geçmiş gün için arşivle (eğer daha önce arşivlenmemişse)
        const archive = Storage.getTaskArchive();
        let archivedCount = 0;

        Object.keys(tasksByDate).forEach(dateStr => {
            if (!archive[dateStr]) {
                Storage.archiveTasksForDate(dateStr, tasksByDate[dateStr]);
                archivedCount++;
            }
        });

        if (archivedCount > 0) {
            console.log(`${archivedCount} geçmiş gün otomatik arşivlendi`);
        }
    },

    // Bugünün görevlerini arşivle
    archiveToday(silent = false) {
        const today = new Date().toISOString().split('T')[0];
        const tasks = Storage.getTasks();

        // Bugünün görevlerini filtrele
        const todayTasks = tasks.filter(task => {
            if (!task.startDate) return false;
            const taskDate = task.startDate.split('T')[0];
            return taskDate === today;
        });

        if (todayTasks.length === 0) {
            if (!silent) App.showToast('Bugün için arşivlenecek görev yok', 'info');
            return;
        }

        Storage.archiveTasksForDate(today, todayTasks);
        if (!silent) App.showToast(`${todayTasks.length} görev arşivlendi`, 'success');
    },

    // Arşivi görüntüle
    showArchive() {
        const modalBody = document.getElementById('modal-body');
        const archive = Storage.getTaskArchive();
        const dates = Storage.getArchivedDates();

        if (dates.length === 0) {
            modalBody.innerHTML = `
                <div class="empty-state" style="text-align: center; padding: 40px;">
                    <div style="font-size: 3rem; margin-bottom: 16px;">📦</div>
                    <div style="color: var(--text-muted);">Henüz arşivlenmiş görev yok</div>
                    <p style="color: var(--text-secondary); margin-top: 8px; font-size: 0.9rem;">
                        Aşağıdaki butona tıklayarak günün görevlerini arşivleyebilirsiniz.
                    </p>
                    <button class="btn btn-primary" id="archive-today-btn" style="margin-top: 16px;">
                        📦 Bugünü Arşivle
                    </button>
                </div>
            `;
        } else {
            modalBody.innerHTML = `
                <div class="archive-container" style="max-height: 60vh; overflow-y: auto;">
                    ${dates.map(date => {
                const dayArchive = archive[date];
                const formattedDate = this.formatDateTurkish(date);
                const completedCount = dayArchive.completed?.length || 0;
                const incompleteCount = dayArchive.incomplete?.length || 0;

                return `
                            <div class="archive-day" style="margin-bottom: 16px; background: var(--bg-tertiary); border-radius: 12px; overflow: hidden;">
                                <div class="archive-day-header" style="display: flex; justify-content: space-between; align-items: center; padding: 12px 16px; background: var(--bg-secondary); cursor: pointer;" data-date="${date}">
                                    <div style="display: flex; align-items: center; gap: 12px;">
                                        <span style="font-size: 1.5rem;">📅</span>
                                        <div>
                                            <div style="font-weight: 600;">${formattedDate}</div>
                                            <div style="font-size: 0.85rem; color: var(--text-muted);">
                                                ✅ ${completedCount} tamamlandı • ⏳ ${incompleteCount} tamamlanmadı
                                            </div>
                                        </div>
                                    </div>
                                    <span class="archive-toggle" style="font-size: 1.2rem; transition: transform 0.2s;">▼</span>
                                </div>
                                <div class="archive-day-content" style="display: none; padding: 16px;">
                                    ${completedCount > 0 ? `
                                        <div class="archive-section" style="margin-bottom: 12px;">
                                            <div style="font-weight: 600; color: var(--success-color); margin-bottom: 8px; display: flex; align-items: center; gap: 8px;">
                                                <span>✅ Tamamlanan</span>
                                                <span style="background: var(--success-color); color: white; padding: 2px 8px; border-radius: 12px; font-size: 0.75rem;">${completedCount}</span>
                                            </div>
                                            ${dayArchive.completed.map(task => `
                                                <div class="archive-task" style="padding: 8px 12px; background: rgba(34, 197, 94, 0.1); border-radius: 8px; margin-bottom: 4px; border-left: 3px solid var(--success-color);">
                                                    <div style="font-weight: 500;">${this.escapeHtml(task.title)}</div>
                                                    ${task.content ? `<div style="font-size: 0.85rem; color: var(--text-muted); margin-top: 4px;">${this.escapeHtml(task.content)}</div>` : ''}
                                                </div>
                                            `).join('')}
                                        </div>
                                    ` : ''}
                                    
                                    ${incompleteCount > 0 ? `
                                        <div class="archive-section">
                                            <div style="font-weight: 600; color: var(--warning-color); margin-bottom: 8px; display: flex; align-items: center; gap: 8px;">
                                                <span>⏳ Tamamlanmayan</span>
                                                <span style="background: var(--warning-color); color: white; padding: 2px 8px; border-radius: 12px; font-size: 0.75rem;">${incompleteCount}</span>
                                            </div>
                                            ${dayArchive.incomplete.map(task => `
                                                <div class="archive-task" style="padding: 8px 12px; background: rgba(245, 158, 11, 0.1); border-radius: 8px; margin-bottom: 4px; border-left: 3px solid var(--warning-color);">
                                                    <div style="font-weight: 500;">${this.escapeHtml(task.title)}</div>
                                                    ${task.content ? `<div style="font-size: 0.85rem; color: var(--text-muted); margin-top: 4px;">${this.escapeHtml(task.content)}</div>` : ''}
                                                </div>
                                            `).join('')}
                                        </div>
                                    ` : ''}
                                </div>
                            </div>
                        `;
            }).join('')}
                </div>
                
                <div style="margin-top: 16px; padding-top: 16px; border-top: 1px solid var(--border-color);">
                    <button class="btn btn-primary" id="archive-today-btn" style="width: 100%;">
                        📦 Bugünü Arşivle
                    </button>
                </div>
            `;
        }

        document.getElementById('modal-title').textContent = '📦 Görev Arşivi';
        document.getElementById('modal-footer').style.display = 'none';

        App.showModal();

        // Arşiv gün başlıklarına tıklama olayı
        document.querySelectorAll('.archive-day-header').forEach(header => {
            header.addEventListener('click', () => {
                const content = header.nextElementSibling;
                const toggle = header.querySelector('.archive-toggle');

                if (content.style.display === 'none') {
                    content.style.display = 'block';
                    toggle.style.transform = 'rotate(180deg)';
                } else {
                    content.style.display = 'none';
                    toggle.style.transform = 'rotate(0deg)';
                }
            });
        });

        // Bugünü arşivle butonu
        document.getElementById('archive-today-btn')?.addEventListener('click', () => {
            this.archiveToday();
            App.hideModal();
            setTimeout(() => this.showArchive(), 300);
        });
    },

    // Tarihi Türkçe formatla
    formatDateTurkish(dateStr) {
        const date = new Date(dateStr);
        const months = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
            'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
        const days = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

        return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}, ${days[date.getDay()]}`;
    }
};
