/**
 * Quotes Module - Özlü sözler yönetimi
 */
const Quotes = {
    // Varsayılan özlü sözler
    defaultQuotes: [
        { text: "Başarı, hazırlık ile fırsatın buluştuğu yerdir.", author: "Seneca" },
        { text: "Bugün yapabileceğini yarına bırakma.", author: "Benjamin Franklin" },
        { text: "Hayatta en hakiki mürşit ilimdir.", author: "Mustafa Kemal Atatürk" },
        { text: "Düşünceleriniz sözleriniz olur, sözleriniz eylemleriniz olur.", author: "Mahatma Gandhi" },
        { text: "Başlamak, bitirenin yarısıdır.", author: "Aristoteles" },
        { text: "Her şey imkansız görünür, ta ki yapılana kadar.", author: "Nelson Mandela" },
        { text: "Zaman, değerini bilene altından daha kıymetlidir.", author: "Theophrastus" },
        { text: "Kendini bil, başkasını tanı; yüz savaşta yüz zafer.", author: "Sun Tzu" },
        { text: "Başarısızlık, başarının baharatıdır.", author: "Truman Capote" },
        { text: "Küçük işleri büyük yapan, büyük işleri mümkün kılar.", author: "Anonim" },
        { text: "Eğitim en güçlü silahıdır dünyayı değiştirmek için.", author: "Nelson Mandela" },
        { text: "Bir gün değil, birinci gün.", author: "Jeff Bezos" },
        { text: "Basitlik, nihai sofistikeliktir.", author: "Leonardo da Vinci" },
        { text: "Öğrenmek pahalıdır, ama cehalet daha pahalıdır.", author: "Benjamin Franklin" },
        { text: "Gelecek, bugün yaptıklarınıza bağlıdır.", author: "Mahatma Gandhi" },
        { text: "Dün tarihtir, yarın bir gizemdir, ama bugün bir armağandır.", author: "Bil Keane" },
        { text: "Hayal ettiğin hayatı yaşa.", author: "Henry David Thoreau" },
        { text: "Yolculuk binlerce adım uzakta da olsa tek bir adımla başlar.", author: "Lao Tzu" },
        { text: "Bilge kişi fırsatları görür, akıllı kişi onları yakalar.", author: "Francis Bacon" },
        { text: "Zamanı boşa harcama, çünkü hayat zamandan yapılmıştır.", author: "Benjamin Franklin" },
        { text: "Mükemmellik bir alışkanlıktır.", author: "Aristoteles" },
        { text: "Düşünce özgürlüğü en büyük zenginliktir.", author: "Voltaire" },
        { text: "Sabır acıdır, meyvesi tatlıdır.", author: "Aristoteles" },
        { text: "Her zorluk, içinde eşit veya daha büyük bir fayda taşır.", author: "Napoleon Hill" },
        { text: "Bilgi güçtür.", author: "Francis Bacon" },
        { text: "Denemekten korkmayın, başarısızlık en iyi öğretmendir.", author: "Thomas Edison" },
        { text: "Hayat, bisiklete binmek gibidir; dengeyi korumak için hareket etmelisin.", author: "Albert Einstein" },
        { text: "İmkansız kelimesi sadece aptalların sözlüğünde bulunur.", author: "Napoleon Bonaparte" },
        { text: "Başarının sırrı, başlamaktır.", author: "Mark Twain" },
        { text: "Tutku olmadan dahi bile sıradandır.", author: "Antoine de Saint-Exupéry" },
        { text: "Değişim hayatın tek sabitidir.", author: "Herakleitos" },
        { text: "İnsanları yargılama, onları anlamaya çalış.", author: "Dale Carnegie" },
        { text: "Her gün kendini biraz daha geliştir.", author: "John Wooden" },
        { text: "Cesaret korkunun yokluğu değil, onun üstesinden gelmektir.", author: "Nelson Mandela" },
        { text: "Kendi yolunu çizmek, başkalarının izinden gitmekten daha zordur ama daha tatmin edicidir.", author: "Ralph Waldo Emerson" },
        { text: "Hayatta en büyük risk, hiç risk almamaktır.", author: "Mark Zuckerberg" },
        { text: "Mutluluk hazır yapılmış değildir, kendi eylemlerinizden gelir.", author: "Dalai Lama" },
        { text: "Gerçek keşif yeni topraklar bulmak değil, yeni gözlerle görmektir.", author: "Marcel Proust" },
        { text: "Başarı nihai değildir, başarısızlık ölümcül değildir; cesaret devam etmektir.", author: "Winston Churchill" },
        { text: "Zorluklar karakteri oluşturur.", author: "Helen Keller" },
        { text: "Bir hedef olmadan plan yapamazsın, bir plan olmadan hedef gerçekleşmez.", author: "Anonim" },
        { text: "Küçük adımlar büyük yolculukların başlangıcıdır.", author: "Anonim" },
        { text: "Okumak, aklın jimnastiğidir.", author: "Joseph Addison" },
        { text: "En karanlık gece bile gün doğumuyla son bulur.", author: "Victor Hugo" },
        { text: "Yapabilirsin çünkü yapabileceğine inanıyorsun.", author: "Vergilius" },
        { text: "Önemli olan ne kadar sert vurduğun değil, ne kadar sert vurulduğunda ayağa kalkabildiğindir.", author: "Rocky Balboa" },
        { text: "Dünyanın en zor şeyi insanların fikirlerini değiştirmek değil, onları düşündürmektir.", author: "George Bernard Shaw" },
        { text: "Hayat kısa, vakit az, umut sonsuz.", author: "Antoine de Saint-Exupéry" },
        { text: "Disiplin, özgürlüğün kapısıdır.", author: "Jocko Willink" },
        { text: "Bugün yaptıkların yarının temelleridir.", author: "Anonim" }
    ],

    // Tüm sözleri al (kullanıcı + varsayılan)
    getAll() {
        const userQuotes = Storage.getQuotes();
        if (userQuotes && userQuotes.length > 0) {
            return userQuotes;
        }
        return this.defaultQuotes;
    },

    // Rastgele söz al
    getRandom() {
        const quotes = this.getAll();
        const randomIndex = Math.floor(Math.random() * quotes.length);
        return quotes[randomIndex];
    },

    // Söz ekle
    add(text, author) {
        let quotes = Storage.getQuotes();
        if (!quotes || quotes.length === 0) {
            quotes = [...this.defaultQuotes];
        }
        quotes.push({ text, author, id: Storage.generateId(), isCustom: true });
        Storage.saveQuotes(quotes);
        return quotes;
    },

    // Söz güncelle
    update(id, text, author) {
        let quotes = Storage.getQuotes();
        if (!quotes || quotes.length === 0) {
            quotes = [...this.defaultQuotes];
        }
        const index = quotes.findIndex(q => q.id === id);
        if (index !== -1) {
            quotes[index] = { ...quotes[index], text, author };
            Storage.saveQuotes(quotes);
        }
        return quotes;
    },

    // Söz sil
    delete(id) {
        let quotes = Storage.getQuotes();
        if (!quotes || quotes.length === 0) {
            quotes = [...this.defaultQuotes];
        }
        const filtered = quotes.filter(q => q.id !== id);
        Storage.saveQuotes(filtered);
        return filtered;
    },

    // Varsayılana sıfırla
    reset() {
        Storage.saveQuotes(null);
        return this.defaultQuotes;
    },

    // Özlü söz düzenleme modalını göster
    showEditor() {
        const quotes = this.getAll();

        const modalBody = document.getElementById('modal-body');
        modalBody.innerHTML = `
            <div class="form-group">
                <button class="btn btn-success" id="add-quote-btn" style="width: 100%;">
                    ➕ Yeni Özlü Söz Ekle
                </button>
            </div>
            
            <div class="form-group" id="new-quote-form" style="display: none;">
                <div class="form-group">
                    <label class="form-label">Söz</label>
                    <textarea class="form-textarea" id="new-quote-text" rows="2"></textarea>
                </div>
                <div class="form-group">
                    <label class="form-label">Yazar</label>
                    <input type="text" class="form-input" id="new-quote-author">
                </div>
                <div style="display: flex; gap: 8px;">
                    <button class="btn btn-primary" id="save-new-quote">Ekle</button>
                    <button class="btn btn-secondary" id="cancel-new-quote">İptal</button>
                </div>
            </div>
            
            <div class="quotes-list" id="quotes-list">
                ${quotes.map((q, i) => `
                    <div class="quote-item" data-index="${i}" data-id="${q.id || i}">
                        <div class="quote-item-text">
                            <div>"${this.escapeHtml(q.text)}"</div>
                            <div class="quote-item-author">— ${this.escapeHtml(q.author)}</div>
                        </div>
                        <div class="quote-item-actions">
                            <button class="btn btn-icon btn-secondary edit-quote" data-index="${i}" title="Düzenle">✏️</button>
                            <button class="btn btn-icon btn-secondary delete-quote" data-index="${i}" title="Sil">🗑️</button>
                        </div>
                    </div>
                `).join('')}
            </div>
            
            <div class="form-group" style="margin-top: 16px;">
                <button class="btn btn-secondary" id="reset-quotes-btn" style="width: 100%;">
                    🔄 Varsayılana Sıfırla
                </button>
            </div>
        `;

        document.getElementById('modal-title').textContent = 'Özlü Sözleri Düzenle';
        document.getElementById('modal-footer').style.display = 'none';
        App.showModal();

        // Event listeners
        this.bindEditorEvents();
    },

    bindEditorEvents() {
        const addBtn = document.getElementById('add-quote-btn');
        const newForm = document.getElementById('new-quote-form');
        const saveNewBtn = document.getElementById('save-new-quote');
        const cancelNewBtn = document.getElementById('cancel-new-quote');
        const resetBtn = document.getElementById('reset-quotes-btn');
        const quotesList = document.getElementById('quotes-list');

        addBtn.addEventListener('click', () => {
            newForm.style.display = 'block';
            addBtn.style.display = 'none';
        });

        cancelNewBtn.addEventListener('click', () => {
            newForm.style.display = 'none';
            addBtn.style.display = 'block';
            document.getElementById('new-quote-text').value = '';
            document.getElementById('new-quote-author').value = '';
        });

        saveNewBtn.addEventListener('click', () => {
            const text = document.getElementById('new-quote-text').value.trim();
            const author = document.getElementById('new-quote-author').value.trim() || 'Anonim';

            if (text) {
                this.add(text, author);
                App.showToast('Özlü söz eklendi', 'success');
                this.showEditor(); // Refresh
            }
        });

        resetBtn.addEventListener('click', () => {
            if (confirm('Tüm özlü sözler varsayılana sıfırlanacak. Emin misiniz?')) {
                this.reset();
                App.showToast('Özlü sözler sıfırlandı', 'info');
                this.showEditor();
            }
        });

        // Edit and delete buttons
        quotesList.querySelectorAll('.edit-quote').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const index = parseInt(btn.dataset.index);
                this.editQuote(index);
            });
        });

        quotesList.querySelectorAll('.delete-quote').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const index = parseInt(btn.dataset.index);
                const quotes = this.getAll();
                if (confirm(`"${quotes[index].text.substring(0, 50)}..." sözünü silmek istediğinize emin misiniz?`)) {
                    this.delete(quotes[index].id || index);
                    App.showToast('Özlü söz silindi', 'success');
                    this.showEditor();
                }
            });
        });
    },

    editQuote(index) {
        const quotes = this.getAll();
        const quote = quotes[index];

        const item = document.querySelector(`.quote-item[data-index="${index}"]`);
        item.innerHTML = `
            <div style="flex: 1;">
                <div class="form-group" style="margin-bottom: 8px;">
                    <textarea class="form-textarea edit-quote-text" rows="2">${this.escapeHtml(quote.text)}</textarea>
                </div>
                <div class="form-group" style="margin-bottom: 8px;">
                    <input type="text" class="form-input edit-quote-author" value="${this.escapeHtml(quote.author)}">
                </div>
                <div style="display: flex; gap: 8px;">
                    <button class="btn btn-primary save-edit-quote">Kaydet</button>
                    <button class="btn btn-secondary cancel-edit-quote">İptal</button>
                </div>
            </div>
        `;

        item.querySelector('.save-edit-quote').addEventListener('click', () => {
            const text = item.querySelector('.edit-quote-text').value.trim();
            const author = item.querySelector('.edit-quote-author').value.trim() || 'Anonim';

            if (text) {
                quotes[index] = { ...quotes[index], text, author };
                Storage.saveQuotes(quotes);
                App.showToast('Özlü söz güncellendi', 'success');
                this.showEditor();
            }
        });

        item.querySelector('.cancel-edit-quote').addEventListener('click', () => {
            this.showEditor();
        });
    },

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
};
