# Görev Takip Uygulaması

Tarayıcı tabanlı, saf JavaScript ile geliştirilmiş görev takip ve organizasyon uygulaması. Herhangi bir kurulum gerektirmez; tek bir HTML dosyasını açarak çalışır.

## Özellikler

- **Takvim** — Aylık görünüm, etkinlik ekleme ve yönetimi
- **Notlar** — Serbest metin notları oluşturma, düzenleme ve silme
- **Görevler** — Yapılacaklar listesi, öncelik ve tamamlanma takibi
- **Kavram Haritası** — Görsel düşünce haritası oluşturma ve düzenleme
- **Widget'lar** — Motivasyon alıntıları ve hızlı özet paneli
- **Veri Senkronizasyonu** — Tüm veriyi taşınabilir JSON dosyasında saklama

## Teknolojiler

| Katman | Teknoloji |
|--------|-----------|
| Yapı | HTML5 |
| Stil | CSS3 (özel, framework yok) |
| Mantık | Vanilla JavaScript (ES6+) |
| Veri Saklama | LocalStorage + JSON dosyası |
| Dosya Erişimi | File System Access API / manuel dışa-içe aktarma |
| Handle Kalıcılığı | IndexedDB |

Harici bağımlılık yoktur.

## Veri Senkronizasyonu

Tüm uygulama verisi (notlar, görevler, arşiv, alıntılar, ayarlar, kavram haritaları) tek bir `app-data.json` dosyasında saklanır. Bu sayede veri tarayıcıya kilitli kalmaz; dosya kopyalanarak farklı bilgisayarlarda kullanılabilir.

### Tarayıcı Desteği

| Tarayıcı | Durum |
|----------|-------|
| Chrome / Edge / Brave | Otomatik dosya senkronizasyonu (File System Access API) |
| Firefox / Safari | Manuel dışa/içe aktarma |

**Not:** File System Access API (`showSaveFilePicker`) Firefox ve Safari'de desteklenmemektedir. Bu tarayıcılarda navbar'daki "💾 Dışa/İçe Aktar" butonu aracılığıyla veri manuel olarak indirilebilir ve yüklenebilir.

### Kullanım

**Chrome (otomatik):**
1. İlk açılışta "Yeni Başla" veya "Mevcut Dosyayı Aç" seçilir
2. Her kayıt işleminde dosya otomatik güncellenir
3. Sonraki açılışlarda tarayıcı izin ister, onaylanınca veri otomatik yüklenir

**Firefox / Safari (manuel):**
1. Navbar'daki "💾 Dışa/İçe Aktar" butonuna tıklanır
2. "İndir" ile mevcut veri `app-data.json` olarak bilgisayara kaydedilir
3. "Dosya Seç" ile daha önce kaydedilen dosya geri yüklenir

## Dosya Yapısı

```
gorev-takip-uygulamasi/
├── index.html          # Uygulama giriş noktası
├── README.md
├── .gitignore
└── assets/
    ├── css/
    │   └── style.css   # Tüm stiller
    └── js/
        ├── app.js      # Ana uygulama, yönlendirme ve dosya UI
        ├── calendar.js
        ├── mindmap.js
        ├── notes.js
        ├── quotes.js
        ├── storage.js  # LocalStorage, dosya senkronizasyonu, dışa/içe aktarma
        ├── tasks.js
        └── widgets.js
```

## Nasıl Çalıştırılır

1. Repoyu klonlayın veya indirin.
2. `index.html` dosyasını bir tarayıcıda açın.

Sunucu, derleme adımı veya bağımlılık kurulumu gerekmez.

## Yazar

**Metin Ertürk** — [github.com/Stroxa](https://github.com/Stroxa)
