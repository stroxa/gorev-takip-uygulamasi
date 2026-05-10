/**
 * Calendar Module - Takvim yönetimi
 */
const Calendar = {
    currentDate: new Date(),
    currentMonth: new Date().getMonth(),
    currentYear: new Date().getFullYear(),

    // Ay isimleri
    monthNames: [
        'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
        'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'
    ],

    // Gün isimleri
    dayNames: ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'],

    // Takvim sayfasını render et
    render() {
        return `
            <div class="calendar-container">
                <div class="calendar-header">
                    <h1 class="calendar-title">${this.monthNames[this.currentMonth]} ${this.currentYear}</h1>
                    <div class="calendar-nav">
                        <button class="calendar-nav-btn" id="prev-month">◀</button>
                        <button class="calendar-nav-btn" id="today-btn">Bugün</button>
                        <button class="calendar-nav-btn" id="next-month">▶</button>
                    </div>
                </div>
                
                <div class="calendar-grid">
                    <div class="calendar-weekdays">
                        ${this.dayNames.map(d => `<div class="calendar-weekday">${d}</div>`).join('')}
                    </div>
                    <div class="calendar-days" id="calendar-days">
                        ${this.renderDays()}
                    </div>
                </div>
            </div>
        `;
    },

    // Günleri render et
    renderDays() {
        const firstDay = new Date(this.currentYear, this.currentMonth, 1);
        const lastDay = new Date(this.currentYear, this.currentMonth + 1, 0);
        const prevLastDay = new Date(this.currentYear, this.currentMonth, 0);

        // Pazartesi = 0 olarak ayarla (Türk takvimi)
        let startDay = firstDay.getDay() - 1;
        if (startDay < 0) startDay = 6;

        const daysInMonth = lastDay.getDate();
        const daysInPrevMonth = prevLastDay.getDate();

        const today = new Date();
        const isCurrentMonth = today.getMonth() === this.currentMonth && today.getFullYear() === this.currentYear;

        const tasks = Storage.getTasks();
        const notes = Storage.getNotes();

        let days = '';

        // Önceki ay günleri
        for (let i = startDay - 1; i >= 0; i--) {
            const day = daysInPrevMonth - i;
            days += `<div class="calendar-day other-month">
                <div class="calendar-day-number">${day}</div>
            </div>`;
        }

        // Bu ay günleri
        for (let i = 1; i <= daysInMonth; i++) {
            const dateStr = `${this.currentYear}-${String(this.currentMonth + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
            const isToday = isCurrentMonth && today.getDate() === i;

            // Bu güne ait görevleri ve notları bul
            const dayTasks = tasks.filter(t => {
                if (!t.startDate) return false;
                return t.startDate.startsWith(dateStr);
            });

            const dayNotes = notes.filter(n => {
                if (!n.expiresAt) return false;
                return n.expiresAt.startsWith(dateStr);
            });

            days += `
                <div class="calendar-day${isToday ? ' today' : ''}" data-date="${dateStr}">
                    <div class="calendar-day-number">${i}</div>
                    <div class="calendar-events">
                        ${dayTasks.slice(0, 2).map(t =>
                `<div class="calendar-event task ${t.completed ? 'completed' : ''}" 
                      style="${t.completed ? 'text-decoration: line-through; opacity: 0.7;' : ''}" 
                      title="${this.escapeHtml(t.title)}">${this.escapeHtml(t.title)}</div>`
            ).join('')}
                        ${dayNotes.slice(0, 2).map(n =>
                `<div class="calendar-event note" title="${this.escapeHtml(n.title)}">${this.escapeHtml(n.title)}</div>`
            ).join('')}
                        ${(dayTasks.length + dayNotes.length) > 4 ?
                    `<div class="calendar-event" style="background: var(--text-muted);">+${dayTasks.length + dayNotes.length - 4} daha</div>` : ''
                }
                    </div>
                </div>
            `;
        }

        // Sonraki ay günleri (grid'i tamamlamak için)
        const totalCells = startDay + daysInMonth;
        const remaining = totalCells % 7 === 0 ? 0 : 7 - (totalCells % 7);

        for (let i = 1; i <= remaining; i++) {
            days += `<div class="calendar-day other-month">
                <div class="calendar-day-number">${i}</div>
            </div>`;
        }

        return days;
    },

    // Navigation event listener'ları bağla (sadece bir kez)
    bindEvents() {
        document.getElementById('prev-month')?.addEventListener('click', () => {
            this.currentMonth--;
            if (this.currentMonth < 0) {
                this.currentMonth = 11;
                this.currentYear--;
            }
            this.updateCalendar();
        });

        document.getElementById('next-month')?.addEventListener('click', () => {
            this.currentMonth++;
            if (this.currentMonth > 11) {
                this.currentMonth = 0;
                this.currentYear++;
            }
            this.updateCalendar();
        });

        document.getElementById('today-btn')?.addEventListener('click', () => {
            const today = new Date();
            this.currentMonth = today.getMonth();
            this.currentYear = today.getFullYear();
            this.updateCalendar();
        });

        // İlk yüklemede gün tıklamalarını bağla
        this.bindDayEvents();
    },

    // Gün tıklama olaylarını bağla (her güncelleme sonrası)
    bindDayEvents() {
        document.querySelectorAll('.calendar-day:not(.other-month)').forEach(day => {
            day.addEventListener('click', () => {
                const date = day.dataset.date;
                if (date) {
                    this.showDayModal(date);
                }
            });
        });
    },

    // Takvimi güncelle
    updateCalendar() {
        const title = document.querySelector('.calendar-title');
        const daysContainer = document.getElementById('calendar-days');

        if (title) {
            title.textContent = `${this.monthNames[this.currentMonth]} ${this.currentYear}`;
        }

        if (daysContainer) {
            daysContainer.innerHTML = this.renderDays();
            this.bindDayEvents(); // Sadece gün tıklamalarını yeniden bağla
        }
    },

    // Gün detay modalı
    showDayModal(dateStr) {
        const [year, month, day] = dateStr.split('-');
        const formattedDate = `${day} ${this.monthNames[parseInt(month) - 1]} ${year}`;

        const tasks = Storage.getTasks().filter(t => t.startDate?.startsWith(dateStr));
        const notes = Storage.getNotes().filter(n => n.expiresAt?.startsWith(dateStr));

        const modalBody = document.getElementById('modal-body');
        modalBody.innerHTML = `
            <div style="margin-bottom: 16px;">
                <h3 style="margin-bottom: 8px;">📋 Görevler (${tasks.length})</h3>
                ${tasks.length > 0 ? tasks.map(t => `
                    <div class="task-item" style="margin-bottom: 8px;">
                        <div class="task-item-header">
                            <input type="checkbox" class="task-checkbox" ${t.completed ? 'checked' : ''}>
                            <span class="task-item-title ${t.completed ? 'completed' : ''}">${this.escapeHtml(t.title)}</span>
                        </div>
                    </div>
                `).join('') : '<p style="color: var(--text-muted);">Bu gün için görev yok</p>'}
            </div>
            
            <div style="margin-bottom: 16px;">
                <h3 style="margin-bottom: 8px;">📝 Notlar (${notes.length})</h3>
                ${notes.length > 0 ? notes.map(n => `
                    <div class="note-card" style="margin-bottom: 8px; padding: 12px;">
                        <div class="note-title">${this.escapeHtml(n.title)}</div>
                        <div class="note-content">${this.escapeHtml(n.content || '')}</div>
                    </div>
                `).join('') : '<p style="color: var(--text-muted);">Bu gün için not yok</p>'}
            </div>
            
            <div style="display: flex; gap: 8px;">
                <button class="btn btn-success" id="add-task-from-calendar" style="flex: 1;">
                    ➕ Görev Ekle
                </button>
                <button class="btn btn-primary" id="add-note-from-calendar" style="flex: 1;">
                    ➕ Not Ekle
                </button>
            </div>
        `;

        document.getElementById('modal-title').textContent = formattedDate;
        document.getElementById('modal-footer').style.display = 'none';
        App.showModal();

        // Takvimden görev/not ekleme
        document.getElementById('add-task-from-calendar')?.addEventListener('click', () => {
            App.hideModal();
            App.navigateTo('tasks');
            setTimeout(() => {
                Tasks.showAddModal(dateStr);
            }, 100);
        });

        document.getElementById('add-note-from-calendar')?.addEventListener('click', () => {
            App.hideModal();
            App.navigateTo('notes');
            setTimeout(() => {
                Notes.showAddModal(dateStr);
            }, 100);
        });
    },

    escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
};
