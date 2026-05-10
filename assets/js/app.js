/**
 * App Module - Ana uygulama
 */
const App = {
    currentPage: 'home',

    // Uygulama başlat
    init() {
        this.bindEvents();

        // Geçmiş tarihli tekrarlayan görevlerin sonraki tekrarlarını oluştur
        Tasks.processRecurringTasks();

        // Geçmiş günlerin görevlerini otomatik arşivle
        Tasks.autoArchivePastDays();

        this.navigateTo('home');
    },

    // Event listener'ları bağla
    bindEvents() {
        // Navigasyon
        document.querySelectorAll('.nav-item').forEach(item => {
            item.addEventListener('click', (e) => {
                e.preventDefault();
                const page = item.dataset.page;
                this.navigateTo(page);
            });
        });

        // Modal kapatma
        document.getElementById('modal-overlay').addEventListener('click', (e) => {
            if (e.target.id === 'modal-overlay') {
                this.hideModal();
            }
        });

        document.getElementById('modal-close').addEventListener('click', () => {
            this.hideModal();
        });

        document.getElementById('modal-cancel').addEventListener('click', () => {
            this.hideModal();
        });

        // ESC tuşu ile modal kapatma
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                this.hideModal();
            }
        });

        // Dosya kurulum modal butonları
        document.getElementById('file-setup-new')?.addEventListener('click', () => {
            this.handleNewFile();
        });

        document.getElementById('file-setup-open')?.addEventListener('click', () => {
            this.handleOpenFile();
        });

        document.getElementById('file-setup-skip')?.addEventListener('click', () => {
            this.hideFileSetupModal();
            this.updateFileStatus(null);
        });

        // Dosya durumu badge tıklama
        document.getElementById('file-status-badge')?.addEventListener('click', () => {
            if (Storage.fileHandle) {
                this.handleDisconnectFile();
            } else if (!Storage.fileApiSupported) {
                this.showExportImportModal();
            } else {
                this.showFileSetupModal();
            }
        });
    },

    // Sayfa navigasyonu
    navigateTo(page) {
        this.currentPage = page;

        // Aktif nav item'ı güncelle
        document.querySelectorAll('.nav-item').forEach(item => {
            item.classList.toggle('active', item.dataset.page === page);
        });

        // Sayfa içeriğini render et
        const content = document.getElementById('main-content');

        switch (page) {
            case 'home':
                content.innerHTML = this.renderHomePage();
                this.bindHomeEvents();
                break;
            case 'calendar':
                content.innerHTML = Calendar.render();
                Calendar.bindEvents();
                break;
            case 'notes':
                content.innerHTML = Notes.render();
                Notes.bindEvents();
                break;
            case 'tasks':
                content.innerHTML = Tasks.render();
                Tasks.bindEvents();
                break;
            case 'mindmap':
                content.innerHTML = Mindmap.render_page();
                Mindmap.init();
                break;
            default:
                content.innerHTML = this.renderHomePage();
        }
    },

    // Ana sayfa render
    renderHomePage() {
        const quote = Quotes.getRandom();
        const tasksToday = Storage.getTasks().filter(t => {
            if (!t.startDate) return false;
            const today = new Date().toISOString().split('T')[0];
            return t.startDate.startsWith(today) && !t.completed;
        }).length;

        const notesCount = Storage.getNotes().filter(n => !n.isExpired).length;
        const totalTasks = Storage.getTasks().filter(t => !t.completed).length;

        return `
            <div class="home-container">
                <div class="welcome-section">
                    <h1 class="welcome-title">Hoş Geldiniz!</h1>
                    <p class="welcome-subtitle">
                        Bugün ${new Date().toLocaleDateString('tr-TR', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric'
        })}
                    </p>
                </div>
                
                <div class="quote-section">
                    <p class="quote-text" id="quote-text">"${this.escapeHtml(quote.text)}"</p>
                    <p class="quote-author" id="quote-author">— ${this.escapeHtml(quote.author)}</p>
                    <div class="quote-actions">
                        <button class="quote-btn" id="new-quote-btn">🔄 Yeni Söz</button>
                        <button class="quote-btn" id="edit-quotes-btn">✏️ Sözleri Düzenle</button>
                    </div>
                </div>

                <!-- Navigation Cards - Özlü sözlerin hemen altında -->
                <div class="nav-cards">
                    <div class="nav-card" data-page="calendar">
                        <span class="nav-card-icon">📅</span>
                        <h3 class="nav-card-title">Takvim</h3>
                        <p class="nav-card-desc">Aylık takvim görünümü</p>
                        <div class="nav-card-stats">📌 Bugün ${tasksToday} görev</div>
                    </div>
                    
                    <div class="nav-card" data-page="notes">
                        <span class="nav-card-icon">📝</span>
                        <h3 class="nav-card-title">Notlar</h3>
                        <p class="nav-card-desc">Notları kategorize et</p>
                        <div class="nav-card-stats">📋 ${notesCount} aktif not</div>
                    </div>
                    
                    <div class="nav-card" data-page="tasks">
                        <span class="nav-card-icon">✅</span>
                        <h3 class="nav-card-title">Görevler</h3>
                        <p class="nav-card-desc">Görevleri yönet</p>
                        <div class="nav-card-stats">📊 ${totalTasks} bekleyen</div>
                    </div>
                    
                    <div class="nav-card" data-page="mindmap">
                        <span class="nav-card-icon">🧠</span>
                        <h3 class="nav-card-title">Kavram Haritası</h3>
                        <p class="nav-card-desc">Fikirleri görselleştir</p>
                        <div class="nav-card-stats">🔗 Görsel düşünme</div>
                    </div>
                </div>

                <!-- Widgets Section -->
                ${Widgets.renderWidgets()}
            </div>
        `;
    },

    // Ana sayfa event'leri
    bindHomeEvents() {
        // Yeni söz butonu
        document.getElementById('new-quote-btn')?.addEventListener('click', () => {
            const quote = Quotes.getRandom();
            document.getElementById('quote-text').textContent = `"${quote.text}"`;
            document.getElementById('quote-author').textContent = `— ${quote.author}`;
        });

        // Sözleri düzenle butonu
        document.getElementById('edit-quotes-btn')?.addEventListener('click', () => {
            Quotes.showEditor();
        });

        // Navigasyon kartları
        document.querySelectorAll('.nav-card').forEach(card => {
            card.addEventListener('click', () => {
                const page = card.dataset.page;
                this.navigateTo(page);
            });
        });

        // Widget event'leri
        Widgets.bindEvents();
    },

    // Modal göster
    showModal() {
        document.getElementById('modal-overlay').classList.add('active');
    },

    // Modal gizle
    hideModal() {
        document.getElementById('modal-overlay').classList.remove('active');
        document.getElementById('modal-footer').style.display = 'flex';
    },

    // Özel onay dialog'u
    showConfirm(message, onConfirm, onCancel = null) {
        const modalBody = document.getElementById('modal-body');
        modalBody.innerHTML = `
            <div class="confirm-dialog">
                <div class="confirm-icon">⚠️</div>
                <p class="confirm-message">${this.escapeHtml(message)}</p>
            </div>
        `;

        document.getElementById('modal-title').textContent = 'Onay';
        document.getElementById('modal-footer').style.display = 'flex';
        document.getElementById('modal-confirm').textContent = 'Evet, Sil';
        document.getElementById('modal-confirm').className = 'btn btn-danger';
        document.getElementById('modal-cancel').textContent = 'İptal';

        document.getElementById('modal-confirm').onclick = () => {
            this.hideModal();
            document.getElementById('modal-confirm').className = 'btn btn-primary';
            if (onConfirm) onConfirm();
        };

        document.getElementById('modal-cancel').onclick = () => {
            this.hideModal();
            document.getElementById('modal-confirm').className = 'btn btn-primary';
            if (onCancel) onCancel();
        };

        this.showModal();
    },

    // Yardım modal'ı
    showHelp(type) {
        const helpTexts = {
            streak: {
                title: '🔥 Streak Nedir?',
                content: `
                    <p>Streak, <strong>üst üste görev hedefini tamamladığınız gün sayısını</strong> gösterir.</p>
                    <ul>
                        <li>Her gün belirlediğiniz sayıda görevi tamamladığınızda streak artar</li>
                        <li>Hafta içi hedefi tutturmazsanız streak sıfırlanır</li>
                        <li>Hafta sonları hedefi tutturursanız streak artmaya devam eder</li>
                        <li>Streak ayarlarını değiştirmek için ✏️ butonuna tıklayın</li>
                    </ul>
                    <p><em>Süreklilik başarının anahtarıdır!</em></p>
                `
            },
            productivity: {
                title: '⭐ Üretkenlik Skoru Nedir?',
                content: `
                    <p>Üretkenlik skoru, <strong>son 7 günde tamamladığınız görevlerin yüzdesini</strong> gösterir.</p>
                    <ul>
                        <li>%100 = Son 7 günde oluşturulan tüm görevler tamamlandı</li>
                        <li>%50 = Görevlerin yarısı tamamlandı</li>
                        <li>%0 = Hiç görev tamamlanmadı</li>
                    </ul>
                    <p><em>Hedefiniz %80 üstü olmalı!</em></p>
                `
            },
            weekly: {
                title: '📊 Haftalık Özet Nedir?',
                content: `
                    <p>Haftalık özet, <strong>son 7 günde günlük tamamladığınız görev sayısını</strong> grafik olarak gösterir.</p>
                    <ul>
                        <li>Her bar, o günkü tamamlanan görev sayısını temsil eder</li>
                        <li>Yeşil bar bugünü gösterir</li>
                        <li>Uzun barlar = Daha üretken günler</li>
                    </ul>
                    <p><em>Tutarlılık artıkça başarı da artar!</em></p>
                `
            }
        };

        const help = helpTexts[type];
        if (!help) return;

        const modalBody = document.getElementById('modal-body');
        modalBody.innerHTML = `
            <div class="help-content">
                ${help.content}
            </div>
        `;

        document.getElementById('modal-title').textContent = help.title;
        document.getElementById('modal-footer').style.display = 'none';

        this.showModal();
    },

    // Toast bildirimi göster
    showToast(message, type = 'info') {
        const container = document.getElementById('toast-container');
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.innerHTML = `
            <span>${message}</span>
        `;

        container.appendChild(toast);

        // 3 saniye sonra kaldır
        setTimeout(() => {
            toast.style.animation = 'toastIn 0.3s ease reverse';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    },

    escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    },

    updateFileStatus(fileName) {
        const badge = document.getElementById('file-status-badge');
        if (!badge) {
            return;
        }
        if (fileName) {
            badge.className = 'nav-item file-status connected';
            badge.title = fileName;
            badge.querySelector('.file-status-dot').textContent = '';
            badge.querySelector('.file-status-name').textContent = fileName;
        } else if (!Storage.fileApiSupported) {
            badge.className = 'nav-item file-status unsupported';
            badge.title = 'Veriyi dışa/içe aktar';
            badge.querySelector('.file-status-dot').textContent = '💾';
            badge.querySelector('.file-status-name').textContent = 'Dışa/İçe Aktar';
        } else {
            badge.className = 'nav-item file-status disconnected';
            badge.title = 'Dosya bağlamak için tıkla';
            badge.querySelector('.file-status-dot').textContent = '📁';
            badge.querySelector('.file-status-name').textContent = 'Dosya Bağla';
        }
    },

    showFileSetupModal() {
        const overlay = document.getElementById('file-setup-overlay');
        if (overlay) {
            overlay.classList.add('active');
        }
    },

    hideFileSetupModal() {
        const overlay = document.getElementById('file-setup-overlay');
        if (overlay) {
            overlay.classList.remove('active');
        }
    },

    async handleNewFile() {
        const fileName = await Storage.connectNewFile();
        if (fileName) {
            this.hideFileSetupModal();
            this.updateFileStatus(fileName);
            this.showToast('Dosya oluşturuldu: ' + fileName, 'success');
        }
    },

    async handleOpenFile() {
        const fileName = await Storage.openExistingFile();
        if (fileName) {
            this.hideFileSetupModal();
            this.updateFileStatus(fileName);
            this.showToast('Dosya yüklendi: ' + fileName, 'success');
            this.navigateTo(this.currentPage);
        }
    },

    async handleDisconnectFile() {
        await Storage.disconnectFile();
        this.updateFileStatus(null);
        this.showToast('Dosya bağlantısı kesildi', 'info');
    },

    showExportImportModal() {
        const modalBody = document.getElementById('modal-body');
        modalBody.innerHTML = `
            <div class="export-import-dialog">
                <div class="export-import-option">
                    <div class="export-import-info">
                        <strong>Dışa Aktar</strong>
                        <span>Tüm veriyi app-data.json olarak indir</span>
                    </div>
                    <button class="btn btn-primary" id="export-btn">İndir</button>
                </div>
                <div class="export-import-option">
                    <div class="export-import-info">
                        <strong>İçe Aktar</strong>
                        <span>Daha önce indirilen app-data.json dosyasını yükle</span>
                    </div>
                    <button class="btn btn-secondary" id="import-btn">Dosya Seç</button>
                    <input type="file" id="import-file-input" accept=".json" style="display:none">
                </div>
            </div>
        `;

        document.getElementById('modal-title').textContent = 'Veri Yönetimi';
        document.getElementById('modal-footer').style.display = 'none';

        document.getElementById('export-btn').addEventListener('click', () => {
            Storage.exportToDownload();
            this.showToast('Dosya indiriliyor...', 'success');
        });

        document.getElementById('import-btn').addEventListener('click', () => {
            document.getElementById('import-file-input').click();
        });

        document.getElementById('import-file-input').addEventListener('change', async (e) => {
            const file = e.target.files[0];
            if (!file) {
                return;
            }
            try {
                await Storage.importFromFile(file);
                this.hideModal();
                this.showToast('Veri yüklendi: ' + file.name, 'success');
                this.navigateTo(this.currentPage);
            } catch (err) {
                this.showToast('Hata: Geçersiz dosya formatı', 'error');
                console.error('Import hatası:', err);
            }
        });

        this.showModal();
    }
};

// Uygulama başlat
document.addEventListener('DOMContentLoaded', async () => {
    const connected = await Storage.initFileSync();
    if (connected) {
        App.updateFileStatus(Storage.fileHandle.name);
    } else {
        if (Storage.fileApiSupported) {
            App.showFileSetupModal();
        } else {
            App.updateFileStatus(null);
        }
    }
    App.init();
});
