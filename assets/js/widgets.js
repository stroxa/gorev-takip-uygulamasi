/**
 * Widgets Module - Anasayfa widget'ları
 */
const Widgets = {
    timerInterval: null,
    countdownInterval: null,
    stopwatchTime: 0,
    countdownTime: 0,
    isStopwatchRunning: false,
    isCountdownRunning: false,

    // ==================== STREAK ====================
    // Yardımcı fonksiyon: Tarih hafta sonu mu?
    isWeekend(date) {
        const day = date.getDay();
        return day === 0 || day === 6; // Pazar = 0, Cumartesi = 6
    },

    // Son iş gününü bul
    getLastWeekday(fromDate) {
        const date = new Date(fromDate);
        date.setDate(date.getDate() - 1);
        while (this.isWeekend(date)) {
            date.setDate(date.getDate() - 1);
        }
        return date.toISOString().split('T')[0];
    },

    // Günlük toplam puanı hesapla
    getDailyPoints(dateStr) {
        const tasks = Storage.getTasks();
        return tasks
            .filter(t => t.completed && t.completedDate && t.completedDate.startsWith(dateStr))
            .reduce((sum, t) => sum + (t.points || (t.difficulty ? t.difficulty * 10 : 10)), 0);
    },

    getStreak() {
        const streakData = Storage.load('productivity-streak', { count: 0, lastDate: null });
        const now = new Date();
        const today = now.toISOString().split('T')[0];
        const streakGoal = this.getStreakGoal(); // Artık puan hedefi (ör: 1000)

        // Bugün toplanan puan
        const completedPointsToday = this.getDailyPoints(today);
        const goalMetToday = completedPointsToday >= streakGoal;

        // Bugün zaten güncellendiyse
        if (streakData.lastDate === today) {
            return streakData.count;
        }

        // Bugün hafta sonu ise - hedef tamamlanmadıysa streak korunur
        if (this.isWeekend(now)) {
            return streakData.count;
        }

        // Bugün hafta içi - son iş gününe bak
        const lastWeekday = this.getLastWeekday(now);

        if (streakData.lastDate === lastWeekday) {
            // Son iş gününde hedef tutturulmuş, bugün de tutturulursa devam
            if (goalMetToday) {
                return streakData.count; // checkAndUpdateStreak'te artırılacak
            }
            return streakData.count;
        } else if (streakData.lastDate && streakData.lastDate !== lastWeekday && streakData.lastDate !== today) {
            // Streak kırıldı - bir veya daha fazla iş günü atlandı
            if (goalMetToday) {
                this.updateStreak(1, today);
                return 1;
            }
            return 0;
        }
        return streakData.count;
    },

    updateStreak(count, date) {
        Storage.save('productivity-streak', { count, lastDate: date });
    },

    // Streak sıfırla
    resetStreak() {
        App.showConfirm('Streak sayacını sıfırlamak istediğinize emin misiniz?', () => {
            this.updateStreak(0, null);
            App.showToast('Streak sıfırlandı', 'info');
            App.navigateTo('home');
        });
    },

    checkAndUpdateStreak() {
        const now = new Date();
        const today = now.toISOString().split('T')[0];
        const streakData = Storage.load('productivity-streak', { count: 0, lastDate: null });
        const streakGoal = this.getStreakGoal();

        // Bugün toplanan puan
        const completedPointsToday = this.getDailyPoints(today);
        const goalMetToday = completedPointsToday >= streakGoal;

        // Hedef tutturulmadıysa güncelleme yapma
        if (!goalMetToday) {
            return;
        }

        // Bugün zaten güncellendiyse
        if (streakData.lastDate === today) {
            return;
        }

        // Hafta sonu veya hafta içi - hedef tutturuldu, streak artır
        const lastWeekday = this.getLastWeekday(now);
        const yesterday = new Date(now);
        yesterday.setDate(yesterday.getDate() - 1);
        const yesterdayStr = yesterday.toISOString().split('T')[0];

        // Son güncelleme dün veya son iş günü ise streak devam eder
        if (streakData.lastDate === lastWeekday || streakData.lastDate === yesterdayStr || streakData.lastDate === null) {
            this.updateStreak((streakData.count || 0) + 1, today);
        } else {
            // Ara günler atlandı, streak 1'den başlar
            this.updateStreak(1, today);
        }
    },

    // ==================== PRODUCTIVITY SCORE ====================
    getProductivityScore() {
        const tasks = Storage.getTasks();
        const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString();

        const weekTasks = tasks.filter(t => t.createdAt && t.createdAt >= weekAgo);
        const completed = weekTasks.filter(t => t.completed).length;
        const total = weekTasks.length;

        if (total === 0) return 0;
        return Math.round((completed / total) * 100);
    },

    // ==================== WEEKLY STATS ====================
    getWeeklyStats() {
        const stats = [];
        const dayNames = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];

        // Son 7 günü pazartesiden başlayarak göster
        const today = new Date();
        const currentDay = today.getDay(); // 0 = Pazar, 1 = Pazartesi...

        // Pazartesiye kaç gün geri gitmeli (Pazartesi = 1)
        const daysFromMonday = currentDay === 0 ? 6 : currentDay - 1;
        const monday = new Date(today);
        monday.setDate(today.getDate() - daysFromMonday);

        for (let i = 0; i < 7; i++) {
            const date = new Date(monday);
            date.setDate(monday.getDate() + i);
            const dateStr = date.toISOString().split('T')[0];
            const dayName = dayNames[date.getDay()];
            const isToday = dateStr === today.toISOString().split('T')[0];

            // O gün toplanan puan
            const points = this.getDailyPoints(dateStr);

            stats.push({ day: dayName, count: points, isToday });
        }

        return stats;
    },

    // ==================== DAILY GOAL ====================
    getDailyGoal() {
        return Storage.load('productivity-daily-goal', 3);
    },

    setDailyGoal(goal) {
        Storage.save('productivity-daily-goal', goal);
    },

    getDailyProgress() {
        const today = new Date().toISOString().split('T')[0];
        return Storage.getTasks().filter(t =>
            t.completed && t.completedDate && t.completedDate.startsWith(today)
        ).length;
    },

    // ==================== STREAK GOAL (POINTS) ====================
    getStreakGoal() {
        return Storage.load('productivity-streak-goal', 1000); // Varsayılan 1000 puan
    },

    setStreakGoal(goal) {
        Storage.save('productivity-streak-goal', goal);
    },

    // ==================== FAVORITE LINKS ====================
    getFavoriteLinks() {
        return Storage.load('productivity-favorite-links', []);
    },

    saveFavoriteLinks(links) {
        Storage.save('productivity-favorite-links', links);
    },

    addFavoriteLink(name, url) {
        const links = this.getFavoriteLinks();
        links.push({ id: Date.now().toString(), name, url });
        this.saveFavoriteLinks(links);
    },

    removeFavoriteLink(id) {
        const links = this.getFavoriteLinks().filter(l => l.id !== id);
        this.saveFavoriteLinks(links);
    },

    // ==================== STOPWATCH ====================
    formatTime(ms, alwaysShowHours = false) {
        const totalSeconds = Math.floor(ms / 1000);
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = totalSeconds % 60;

        if (hours > 0 || alwaysShowHours) {
            return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
        }
        return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    },

    startStopwatch() {
        if (this.isStopwatchRunning) return;
        this.isStopwatchRunning = true;
        const startTime = Date.now() - this.stopwatchTime;

        this.timerInterval = setInterval(() => {
            this.stopwatchTime = Date.now() - startTime;
            this.updateStopwatchDisplay();
        }, 100);

        this.updateStopwatchButtons();
    },

    pauseStopwatch() {
        this.isStopwatchRunning = false;
        clearInterval(this.timerInterval);
        this.updateStopwatchButtons();
    },

    resetStopwatch() {
        this.pauseStopwatch();
        this.stopwatchTime = 0;
        this.updateStopwatchDisplay();
    },

    updateStopwatchDisplay() {
        const display = document.getElementById('stopwatch-display');
        if (display) {
            display.textContent = this.formatTime(this.stopwatchTime);
        }
    },

    updateStopwatchButtons() {
        const startBtn = document.getElementById('stopwatch-start');
        const pauseBtn = document.getElementById('stopwatch-pause');
        if (startBtn && pauseBtn) {
            startBtn.style.display = this.isStopwatchRunning ? 'none' : 'inline-flex';
            pauseBtn.style.display = this.isStopwatchRunning ? 'inline-flex' : 'none';
        }
    },

    // ==================== COUNTDOWN ====================
    startCountdown() {
        if (this.isCountdownRunning || this.countdownTime <= 0) return;
        this.isCountdownRunning = true;

        this.countdownInterval = setInterval(() => {
            this.countdownTime -= 1000;
            this.updateCountdownDisplay();

            if (this.countdownTime <= 0) {
                this.stopCountdown();
                this.countdownFinished();
            }
        }, 1000);

        this.updateCountdownButtons();
    },

    pauseCountdown() {
        this.isCountdownRunning = false;
        clearInterval(this.countdownInterval);
        this.updateCountdownButtons();
    },

    stopCountdown() {
        this.pauseCountdown();
        this.countdownTime = 0;
        this.updateCountdownDisplay();
    },

    setCountdownTime(hours, minutes, seconds) {
        this.countdownTime = (hours * 3600 + minutes * 60 + seconds) * 1000;
        this.updateCountdownDisplay();
    },

    countdownFinished() {
        // Ses çal veya bildirim göster
        App.showToast('⏰ Geri sayım tamamlandı!', 'success');
        // Titreşim efekti
        const display = document.getElementById('countdown-display');
        if (display) {
            display.style.animation = 'pulse 0.5s ease 3';
            setTimeout(() => display.style.animation = '', 1500);
        }
    },

    updateCountdownDisplay() {
        const display = document.getElementById('countdown-display');
        if (display) {
            display.textContent = this.formatTime(Math.max(0, this.countdownTime), true);
        }
    },

    updateCountdownButtons() {
        const startBtn = document.getElementById('countdown-start');
        const pauseBtn = document.getElementById('countdown-pause');
        if (startBtn && pauseBtn) {
            startBtn.style.display = this.isCountdownRunning ? 'none' : 'inline-flex';
            pauseBtn.style.display = this.isCountdownRunning ? 'inline-flex' : 'none';
        }
    },

    // ==================== RENDER ====================
    renderWidgets() {
        const streak = this.getStreak();
        const score = this.getProductivityScore();
        const weeklyStats = this.getWeeklyStats();
        // const dailyGoal = this.getDailyGoal(); // Artık puan widget'ı var, bu belki kalkabilir veya kalabilir. Kullanıcı istemediyse kalksın.
        // Kullanıcı "Points widget separate" dedi, daily goal widget'ı hakkında bir şey demedi ama "Anasayfaya görev puanı kısmı eklenecek" dedi.
        // Daily Goal (Görev Sayısı) widget'ını koruyalım, yanına Puan widget'ı ekleyelim.
        const dailyGoal = this.getDailyGoal();
        const dailyProgress = this.getDailyProgress();

        const dailyPoints = this.getDailyPoints(new Date().toISOString().split('T')[0]);

        const links = this.getFavoriteLinks();
        // Grafik için max değeri bul (puan olduğu için 0 olsa bile scale bozulmasın)
        const maxStat = Math.max(...weeklyStats.map(s => s.count), 100); // 0 ise en az 100 olsun

        return `
            <div class="widgets-grid">
                <!-- Row 1: Streak & Points (Span 3 each => 4 items = 12) -->
                <div class="widget-card widget-streak" style="grid-column: span 3;">
                    <div class="widget-header">
                        <span class="widget-icon">🔥</span>
                        <span class="widget-title">Streak</span>
                        <div style="display:flex; gap:4px;">
                             <button class="widget-edit-btn" id="reset-streak-btn" title="Sıfırla">🔄</button>
                             <button class="widget-edit-btn" id="edit-streak-btn" title="Ayarlar">✏️</button>
                        </div>
                    </div>
                    <div class="widget-value">${streak}</div>
                    <div class="widget-label">gün üst üste</div>
                </div>

                <div class="widget-card widget-points" style="grid-column: span 3; background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: white;">
                    <div class="widget-header">
                        <span class="widget-icon">🏆</span>
                        <span class="widget-title" style="color: white;">Bugünkü Puan</span>
                    </div>
                    <div class="widget-value" style="color: white;">${dailyPoints}</div>
                    <div class="widget-label" style="color: rgba(255,255,255,0.8);">Puan</div>
                </div>
                
                <div class="widget-card widget-score" style="grid-column: span 3;">
                    <div class="widget-header">
                        <span class="widget-icon">⭐</span>
                        <span class="widget-title">Üretkenlik</span>
                    </div>
                    <div class="widget-value">${score}%</div>
                    <div class="widget-progress-bar">
                        <div class="widget-progress-fill" style="width: ${score}%"></div>
                    </div>
                </div>
                
                <div class="widget-card widget-goal" style="grid-column: span 3;">
                    <div class="widget-header">
                        <span class="widget-icon">🎯</span>
                        <span class="widget-title">Günlük Hedef</span>
                        <button class="widget-edit-btn" id="edit-goal-btn">✏️</button>
                    </div>
                    <div class="widget-goal-progress">
                        <span class="widget-goal-current">${dailyProgress}</span>
                        <span class="widget-goal-separator">/</span>
                        <span class="widget-goal-target">${dailyGoal}</span>
                    </div>
                    <div class="widget-progress-bar">
                        <div class="widget-progress-fill ${dailyProgress >= dailyGoal ? 'complete' : ''}" 
                             style="width: ${Math.min(100, (dailyProgress / dailyGoal) * 100)}%"></div>
                    </div>
                </div>
                
                <!-- Row 2: Weekly Chart (Span 12) -->
                <div class="widget-card widget-chart widget-full-row" style="grid-column: span 12;">
                    <div class="widget-header">
                        <span class="widget-icon">📊</span>
                        <span class="widget-title">Haftalık Puan Özeti</span>
                    </div>
                    <div class="widget-chart-bars">
                        ${weeklyStats.map(stat => `
                            <div class="chart-bar-container">
                                <div class="chart-bar ${stat.isToday ? 'today' : ''}" 
                                     style="height: ${stat.count > 0 ? (stat.count / maxStat) * 100 : 5}%"
                                     title="${stat.count} Puan">
                                    <span class="chart-bar-value">${stat.count}</span>
                                </div>
                                <span class="chart-bar-label">${stat.day}</span>
                            </div>
                        `).join('')}
                    </div>
                </div>
                
                <!-- Row 3: Timers & Links (Span 4 each => 3 items = 12) -->
                <div class="widget-card widget-stopwatch" style="grid-column: span 4;">
                    <div class="widget-header">
                        <span class="widget-icon">⏱️</span>
                        <span class="widget-title">Kronometre</span>
                    </div>
                    <div class="timer-display" id="stopwatch-display">00:00</div>
                    <div class="timer-controls">
                        <button class="timer-btn start" id="stopwatch-start">▶️ Başlat</button>
                        <button class="timer-btn pause" id="stopwatch-pause" style="display:none">⏸️ Durdur</button>
                        <button class="timer-btn reset" id="stopwatch-reset">🔄 Sıfırla</button>
                    </div>
                </div>
                
                <div class="widget-card widget-countdown" style="grid-column: span 4;">
                    <div class="widget-header">
                        <span class="widget-icon">⏳</span>
                        <span class="widget-title">Geri Sayım</span>
                    </div>
                    <div class="countdown-inputs">
                        <input type="number" id="countdown-hours" class="countdown-input" placeholder="sa" min="0" max="99" value="0">
                        <span class="countdown-separator">:</span>
                        <input type="number" id="countdown-minutes" class="countdown-input" placeholder="dk" min="0" max="59" value="5">
                        <span class="countdown-separator">:</span>
                        <input type="number" id="countdown-seconds" class="countdown-input" placeholder="sn" min="0" max="59" value="0">
                        <button class="timer-btn set" id="countdown-set">Ayarla</button>
                    </div>
                    <div class="timer-display" id="countdown-display">00:05:00</div>
                    <div class="timer-controls">
                        <button class="timer-btn start" id="countdown-start">▶️ Başlat</button>
                        <button class="timer-btn pause" id="countdown-pause" style="display:none">⏸️ Durdur</button>
                        <button class="timer-btn reset" id="countdown-stop">⏹️ Durdur</button>
                    </div>
                </div>
                
                <div class="widget-card widget-links" style="grid-column: span 4;">
                    <div class="widget-header">
                        <span class="widget-icon">🔗</span>
                        <span class="widget-title">Favori Linkler</span>
                        <button class="widget-edit-btn" id="add-link-btn">➕</button>
                    </div>
                    <div class="links-list" id="links-list">
                        ${links.length > 0 ? links.map(link => `
                            <div class="link-item">
                                <a href="${this.escapeHtml(link.url)}" target="_blank" class="link-name">${this.escapeHtml(link.name)}</a>
                                <button class="link-delete" data-id="${link.id}">🗑️</button>
                            </div>
                        `).join('') : '<div class="empty-links">Henüz link eklenmemiş</div>'}
                    </div>
                </div>
            </div>
        `;
    },

    bindEvents() {
        // Stopwatch
        document.getElementById('stopwatch-start')?.addEventListener('click', () => this.startStopwatch());
        document.getElementById('stopwatch-pause')?.addEventListener('click', () => this.pauseStopwatch());
        document.getElementById('stopwatch-reset')?.addEventListener('click', () => this.resetStopwatch());

        // Countdown
        document.getElementById('countdown-set')?.addEventListener('click', () => {
            const hours = parseInt(document.getElementById('countdown-hours').value) || 0;
            const mins = parseInt(document.getElementById('countdown-minutes').value) || 0;
            const secs = parseInt(document.getElementById('countdown-seconds').value) || 0;
            this.setCountdownTime(hours, mins, secs);
        });
        document.getElementById('countdown-start')?.addEventListener('click', () => this.startCountdown());
        document.getElementById('countdown-pause')?.addEventListener('click', () => this.pauseCountdown());
        document.getElementById('countdown-stop')?.addEventListener('click', () => this.stopCountdown());

        // Daily Goal Edit
        document.getElementById('edit-goal-btn')?.addEventListener('click', () => this.showGoalEditor());

        // Add Link
        document.getElementById('add-link-btn')?.addEventListener('click', () => this.showAddLinkModal());

        // Delete Links
        document.querySelectorAll('.link-delete').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                const linkId = btn.dataset.id;
                App.showConfirm('Bu linki silmek istediğinize emin misiniz?', () => {
                    this.removeFavoriteLink(linkId);
                    App.navigateTo('home');
                });
            });
        });

        // Streak Edit & Reset
        document.getElementById('edit-streak-btn')?.addEventListener('click', () => this.showStreakEditor());
        document.getElementById('reset-streak-btn')?.addEventListener('click', () => this.resetStreak());

        // Help Buttons (Artık kullanılmıyor olabilir ama kalsın)
        // document.getElementById('help-streak-btn')?.addEventListener('click', () => App.showHelp('streak'));

        // Initial countdown display
        this.setCountdownTime(0, 5, 0);
    },

    showGoalEditor() {
        const current = this.getDailyGoal();

        const modalBody = document.getElementById('modal-body');
        modalBody.innerHTML = `
            <div class="form-group">
                <label class="form-label">Günlük Hedef (Görev Sayısı)</label>
                <div style="display: flex; gap: 12px; align-items: center; margin-bottom: 16px;">
                    <button class="btn btn-secondary goal-preset" data-value="3">3</button>
                    <button class="btn btn-secondary goal-preset" data-value="5">5</button>
                    <button class="btn btn-secondary goal-preset" data-value="8">8</button>
                    <button class="btn btn-secondary goal-preset" data-value="10">10</button>
                </div>
                <div class="confirm-dialog" style="text-align: left; padding: 0; background: transparent;">
                    <input type="number" class="form-input" id="daily-goal-input" value="${current}" min="1" max="50" style="font-size: 1.2rem; text-align: center;">
                </div>
                <p class="form-text" style="text-align: center; margin-top: 8px;">
                    Her gün tamamlamayı hedeflediğiniz görev sayısı.
                </p>
            </div>
        `;

        document.getElementById('modal-title').textContent = 'Günlük Hedef';
        document.getElementById('modal-footer').style.display = 'flex';
        document.getElementById('modal-confirm').textContent = 'Kaydet';

        // Preset buttons
        modalBody.querySelectorAll('.goal-preset').forEach(btn => {
            btn.addEventListener('click', () => {
                document.getElementById('daily-goal-input').value = btn.dataset.value;
            });
        });

        // Save action
        document.getElementById('modal-confirm').onclick = () => {
            const input = document.getElementById('daily-goal-input');
            const goal = parseInt(input.value);

            if (goal > 0 && goal <= 100) {
                this.setDailyGoal(goal);
                App.hideModal();
                App.navigateTo('home');
                App.showToast('Günlük hedef güncellendi', 'success');
            } else {
                App.showToast('Lütfen 1-100 arası bir değer girin', 'error');
            }
        };

        App.showModal();
    },

    showStreakEditor() {
        const current = this.getStreakGoal();

        const modalBody = document.getElementById('modal-body');
        modalBody.innerHTML = `
            <div class="form-group">
                <label class="form-label">Streak için Günlük PUAN Hedefi</label>
                <p class="form-text" style="margin-bottom: 16px; color: var(--text-secondary);">
                    Her gün bu kadar PUAN toplarsanız streak'iniz artar.
                    (Ör: Zorluk 1 = 10 Puan, Zorluk 10 = 100 Puan)
                </p>
                <div style="display: flex; gap: 12px; align-items: center; margin-bottom: 16px;">
                    <button class="btn btn-secondary streak-preset" data-value="500">500</button>
                    <button class="btn btn-secondary streak-preset" data-value="1000">1000</button>
                    <button class="btn btn-secondary streak-preset" data-value="1500">1500</button>
                    <button class="btn btn-secondary streak-preset" data-value="2000">2000</button>
                </div>
                <div class="confirm-dialog" style="text-align: left; padding: 0; background: transparent;">
                    <input type="number" class="form-input" id="streak-goal-input" value="${current}" min="10" max="10000" style="font-size: 1.2rem; text-align: center;">
                </div>
            </div>
        `;

        document.getElementById('modal-title').textContent = '🔥 Streak Ayarları';
        document.getElementById('modal-footer').style.display = 'flex';
        document.getElementById('modal-confirm').textContent = 'Kaydet';

        // Preset buttons
        modalBody.querySelectorAll('.streak-preset').forEach(btn => {
            btn.addEventListener('click', () => {
                document.getElementById('streak-goal-input').value = btn.dataset.value;
            });
        });

        // Save action
        document.getElementById('modal-confirm').onclick = () => {
            const input = document.getElementById('streak-goal-input');
            const goal = parseInt(input.value);

            if (goal > 0 && goal <= 10000) {
                this.setStreakGoal(goal);
                App.hideModal();
                App.navigateTo('home');
                App.showToast('Streak hedefi güncellendi', 'success');
            } else {
                App.showToast('Lütfen geçerli bir değer girin', 'error');
            }
        };

        App.showModal();
    },

    showAddLinkModal() {
        const name = prompt('Link adı:');
        if (!name) return;

        let url = prompt('URL:');
        if (!url) return;

        if (!url.startsWith('http://') && !url.startsWith('https://')) {
            url = 'https://' + url;
        }

        this.addFavoriteLink(name, url);
        App.navigateTo('home');
        App.showToast('Link eklendi', 'success');
    },

    escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
};
