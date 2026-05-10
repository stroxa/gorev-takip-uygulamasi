/**
 * Storage Module - localStorage yönetimi ve dosya senkronizasyonu
 */
const Storage = {
    KEYS: {
        NOTES: 'productivity-notes',
        TASKS: 'productivity-tasks',
        TASK_ARCHIVE: 'productivity-task-archive',
        QUOTES: 'productivity-quotes',
        SETTINGS: 'productivity-settings'
    },

    MINDMAP_INDEX_KEY: 'kavram-haritasi-index',
    MINDMAP_MAP_PREFIX: 'kavram-haritasi-map-',
    FILE_HANDLE_DB_NAME: 'app-file-sync',
    FILE_HANDLE_DB_STORE: 'handles',
    FILE_HANDLE_DB_KEY: 'app-data-file-handle',

    fileHandle: null,
    fileApiSupported: typeof window !== 'undefined' && 'showSaveFilePicker' in window,

    // Generate unique ID
    generateId() {
        return 'id_' + Math.random().toString(36).substr(2, 9) + '_' + Date.now().toString(36);
    },

    // Save data
    save(key, data) {
        try {
            localStorage.setItem(key, JSON.stringify(data));
            this.syncToFile();
            return true;
        } catch (e) {
            console.error('Storage save error:', e);
            return false;
        }
    },

    // --- File Sync ---

    getAllData() {
        const mindmapIndex = this.load(this.MINDMAP_INDEX_KEY, null);
        const mindmapMaps = {};
        if (mindmapIndex && mindmapIndex.maps) {
            mindmapIndex.maps.forEach(mapInfo => {
                const mapData = this.load(this.MINDMAP_MAP_PREFIX + mapInfo.id, null);
                if (mapData) {
                    mindmapMaps[mapInfo.id] = mapData;
                }
            });
        }

        return {
            version: 1,
            savedAt: new Date().toISOString(),
            notes: this.load(this.KEYS.NOTES, []),
            tasks: this.load(this.KEYS.TASKS, []),
            taskArchive: this.load(this.KEYS.TASK_ARCHIVE, {}),
            quotes: this.load(this.KEYS.QUOTES, null),
            settings: this.load(this.KEYS.SETTINGS, {}),
            mindmaps: {
                index: mindmapIndex,
                maps: mindmapMaps
            }
        };
    },

    loadAllData(data) {
        if (!data || data.version !== 1) {
            console.error('loadAllData: geçersiz veri formatı', data);
            return;
        }

        if (data.notes !== null && data.notes !== undefined) {
            localStorage.setItem(this.KEYS.NOTES, JSON.stringify(data.notes));
        }
        if (data.tasks !== null && data.tasks !== undefined) {
            localStorage.setItem(this.KEYS.TASKS, JSON.stringify(data.tasks));
        }
        if (data.taskArchive !== null && data.taskArchive !== undefined) {
            localStorage.setItem(this.KEYS.TASK_ARCHIVE, JSON.stringify(data.taskArchive));
        }
        if (data.quotes !== null && data.quotes !== undefined) {
            localStorage.setItem(this.KEYS.QUOTES, JSON.stringify(data.quotes));
        }
        if (data.settings !== null && data.settings !== undefined) {
            localStorage.setItem(this.KEYS.SETTINGS, JSON.stringify(data.settings));
        }

        if (data.mindmaps && data.mindmaps.index) {
            localStorage.setItem(this.MINDMAP_INDEX_KEY, JSON.stringify(data.mindmaps.index));
            if (data.mindmaps.maps) {
                Object.entries(data.mindmaps.maps).forEach(([mapId, mapData]) => {
                    localStorage.setItem(this.MINDMAP_MAP_PREFIX + mapId, JSON.stringify(mapData));
                });
            }
        }
    },

    async syncToFile() {
        if (!this.fileHandle) {
            return;
        }
        try {
            const writable = await this.fileHandle.createWritable();
            await writable.write(JSON.stringify(this.getAllData(), null, 2));
            await writable.close();
        } catch (e) {
            console.error('syncToFile hatasi:', e);
        }
    },

    async loadFromFile() {
        if (!this.fileHandle) {
            return false;
        }
        try {
            const file = await this.fileHandle.getFile();
            const text = await file.text();
            const data = JSON.parse(text);
            this.loadAllData(data);
            return true;
        } catch (e) {
            console.error('loadFromFile hatasi:', e);
            return false;
        }
    },

    openIndexedDb() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(this.FILE_HANDLE_DB_NAME, 1);
            request.onupgradeneeded = (event) => {
                event.target.result.createObjectStore(this.FILE_HANDLE_DB_STORE);
            };
            request.onsuccess = (event) => resolve(event.target.result);
            request.onerror = (event) => reject(event.target.error);
        });
    },

    async saveHandleToDb(handle) {
        try {
            const db = await this.openIndexedDb();
            return new Promise((resolve, reject) => {
                const tx = db.transaction(this.FILE_HANDLE_DB_STORE, 'readwrite');
                tx.objectStore(this.FILE_HANDLE_DB_STORE).put(handle, this.FILE_HANDLE_DB_KEY);
                tx.oncomplete = () => resolve();
                tx.onerror = (event) => reject(event.target.error);
            });
        } catch (e) {
            console.error('saveHandleToDb hatasi:', e);
        }
    },

    async loadHandleFromDb() {
        try {
            const db = await this.openIndexedDb();
            return new Promise((resolve, reject) => {
                const tx = db.transaction(this.FILE_HANDLE_DB_STORE, 'readonly');
                const request = tx.objectStore(this.FILE_HANDLE_DB_STORE).get(this.FILE_HANDLE_DB_KEY);
                request.onsuccess = (event) => resolve(event.target.result || null);
                request.onerror = (event) => reject(event.target.error);
            });
        } catch (e) {
            console.error('loadHandleFromDb hatasi:', e);
            return null;
        }
    },

    async clearHandleFromDb() {
        try {
            const db = await this.openIndexedDb();
            return new Promise((resolve, reject) => {
                const tx = db.transaction(this.FILE_HANDLE_DB_STORE, 'readwrite');
                tx.objectStore(this.FILE_HANDLE_DB_STORE).delete(this.FILE_HANDLE_DB_KEY);
                tx.oncomplete = () => resolve();
                tx.onerror = (event) => reject(event.target.error);
            });
        } catch (e) {
            console.error('clearHandleFromDb hatasi:', e);
        }
    },

    async initFileSync() {
        if (!this.fileApiSupported) {
            return false;
        }
        const handle = await this.loadHandleFromDb();
        if (!handle) {
            return false;
        }
        try {
            const permission = await handle.requestPermission({ mode: 'readwrite' });
            if (permission !== 'granted') {
                return false;
            }
            this.fileHandle = handle;
            await this.loadFromFile();
            return true;
        } catch (e) {
            console.error('initFileSync hatasi:', e);
            return false;
        }
    },

    async connectNewFile() {
        try {
            const handle = await window.showSaveFilePicker({
                suggestedName: 'app-data.json',
                types: [{ description: 'JSON Dosyası', accept: { 'application/json': ['.json'] } }]
            });
            this.fileHandle = handle;
            await this.saveHandleToDb(handle);
            await this.syncToFile();
            return handle.name;
        } catch (e) {
            if (e.name !== 'AbortError') {
                console.error('connectNewFile hatasi:', e);
            }
            return null;
        }
    },

    async openExistingFile() {
        try {
            const [handle] = await window.showOpenFilePicker({
                types: [{ description: 'JSON Dosyası', accept: { 'application/json': ['.json'] } }]
            });
            this.fileHandle = handle;
            await this.saveHandleToDb(handle);
            await this.loadFromFile();
            return handle.name;
        } catch (e) {
            if (e.name !== 'AbortError') {
                console.error('openExistingFile hatasi:', e);
            }
            return null;
        }
    },

    async disconnectFile() {
        this.fileHandle = null;
        await this.clearHandleFromDb();
    },

    exportToDownload() {
        const data = this.getAllData();
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'app-data.json';
        link.click();
        URL.revokeObjectURL(url);
    },

    importFromFile(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const data = JSON.parse(e.target.result);
                    this.loadAllData(data);
                    resolve();
                } catch (err) {
                    reject(err);
                }
            };
            reader.onerror = () => reject(reader.error);
            reader.readAsText(file);
        });
    },

    // Load data
    load(key, defaultValue = null) {
        try {
            const data = localStorage.getItem(key);
            return data ? JSON.parse(data) : defaultValue;
        } catch (e) {
            console.error('Storage load error:', e);
            return defaultValue;
        }
    },

    // Notes
    getNotes() {
        return this.load(this.KEYS.NOTES, []);
    },

    saveNotes(notes) {
        return this.save(this.KEYS.NOTES, notes);
    },

    addNote(note) {
        const notes = this.getNotes();
        note.id = this.generateId();
        note.createdAt = new Date().toISOString();
        notes.push(note);
        this.saveNotes(notes);
        return note;
    },

    updateNote(id, updates) {
        const notes = this.getNotes();
        const index = notes.findIndex(n => n.id === id);
        if (index !== -1) {
            notes[index] = { ...notes[index], ...updates, updatedAt: new Date().toISOString() };
            this.saveNotes(notes);
            return notes[index];
        }
        return null;
    },

    deleteNote(id) {
        const notes = this.getNotes();
        const filtered = notes.filter(n => n.id !== id);
        this.saveNotes(filtered);
    },

    // Tasks
    getTasks() {
        return this.load(this.KEYS.TASKS, []);
    },

    saveTasks(tasks) {
        return this.save(this.KEYS.TASKS, tasks);
    },

    addTask(task) {
        const tasks = this.getTasks();
        task.id = this.generateId();
        task.createdAt = new Date().toISOString();
        tasks.push(task);
        this.saveTasks(tasks);
        return task;
    },

    updateTask(id, updates) {
        const tasks = this.getTasks();
        const index = tasks.findIndex(t => t.id === id);
        if (index !== -1) {
            tasks[index] = { ...tasks[index], ...updates, updatedAt: new Date().toISOString() };
            this.saveTasks(tasks);
            return tasks[index];
        }
        return null;
    },

    deleteTask(id) {
        const tasks = this.getTasks();
        const filtered = tasks.filter(t => t.id !== id);
        this.saveTasks(filtered);
    },

    // Quotes
    getQuotes() {
        return this.load(this.KEYS.QUOTES, null);
    },

    saveQuotes(quotes) {
        return this.save(this.KEYS.QUOTES, quotes);
    },

    // Settings
    getSettings() {
        return this.load(this.KEYS.SETTINGS, {});
    },

    saveSettings(settings) {
        return this.save(this.KEYS.SETTINGS, settings);
    },

    // Task Archive
    getTaskArchive() {
        return this.load(this.KEYS.TASK_ARCHIVE, {});
    },

    saveTaskArchive(archive) {
        return this.save(this.KEYS.TASK_ARCHIVE, archive);
    },

    // Belirli tarih için görevleri arşivle
    archiveTasksForDate(dateStr, tasks) {
        const archive = this.getTaskArchive();

        // Görevleri tamamlanan ve tamamlanmayan olarak ayır
        const completed = tasks.filter(t => t.completed);
        const incomplete = tasks.filter(t => !t.completed);

        archive[dateStr] = {
            completed: completed.map(t => ({
                id: t.id,
                title: t.title,
                content: t.content,
                type: t.type,
                subcategory: t.subcategory,
                completedDate: t.completedDate,
                subtasks: t.subtasks
            })),
            incomplete: incomplete.map(t => ({
                id: t.id,
                title: t.title,
                content: t.content,
                type: t.type,
                subcategory: t.subcategory,
                subtasks: t.subtasks
            })),
            archivedAt: new Date().toISOString()
        };

        this.saveTaskArchive(archive);
        return archive[dateStr];
    },

    // Belirli tarihin arşivini al
    getArchiveForDate(dateStr) {
        const archive = this.getTaskArchive();
        return archive[dateStr] || null;
    },

    // Arşivlenmiş tarihlerin listesini al (en yeniden eskiye)
    getArchivedDates() {
        const archive = this.getTaskArchive();
        return Object.keys(archive).sort((a, b) => new Date(b) - new Date(a));
    }
};
