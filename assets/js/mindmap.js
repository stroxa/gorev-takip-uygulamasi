/**
 * Mindmap Module - Kavram Haritası
 * Ana uygulamaya entegre edilmiş modül yapısı
 */
const Mindmap = {
    // Application State
    state: {
        maps: [],
        activeMapId: null,
        selectedNodeId: null,
        selectedEdgeId: null,
        editingNodeId: null,
        connectMode: false,
        connectFromId: null,
        zoom: 1,
        panX: 0,
        panY: 0,
        isDragging: false,
        isPanning: false,
        dragOffset: { x: 0, y: 0 },
        history: [],
        historyIndex: -1,
        maxHistory: 50,
        lastClickTime: 0,
        lastClickNodeId: null,
        lastPanPoint: { x: 0, y: 0 }
    },

    // DOM References
    elements: {},

    // Initialize the mindmap
    init() {
        this.cacheElements();
        if (!this.elements.canvas) {
            console.error('Mindmap canvas not found');
            return;
        }
        this.loadFromLocalStorage();
        this.bindEvents();
        this.render();
        this.updatePropertiesPanel();
    },

    // Cache DOM elements
    cacheElements() {
        this.elements = {
            canvas: document.getElementById('mindmap-canvas'),
            canvasGroup: document.getElementById('mindmap-canvas-group'),
            nodesGroup: document.getElementById('mindmap-nodes-group'),
            edgesGroup: document.getElementById('mindmap-edges-group'),
            mapList: document.getElementById('mindmap-map-list'),
            contextMenu: document.getElementById('mindmap-context-menu'),
            edgeContextMenu: document.getElementById('mindmap-edge-context-menu'),
            searchInput: document.getElementById('mindmap-search-input'),
            searchResults: document.getElementById('mindmap-search-results'),
            zoomIndicator: document.getElementById('mindmap-zoom-indicator'),
            tooltip: document.getElementById('mindmap-tooltip'),
            inlineEditor: document.getElementById('mindmap-inline-editor'),
            nodeProperties: document.getElementById('mindmap-node-properties'),
            edgeProperties: document.getElementById('mindmap-edge-properties'),
            noSelection: document.getElementById('mindmap-no-selection')
        };
    },

    // Generate unique ID
    generateId() {
        return 'id_' + Math.random().toString(36).substr(2, 9) + '_' + Date.now().toString(36);
    },

    // Get current map
    getCurrentMap() {
        return this.state.maps.find(m => m.id === this.state.activeMapId);
    },

    // Save state to history
    saveToHistory() {
        const snapshot = JSON.stringify(this.state.maps);
        this.state.history = this.state.history.slice(0, this.state.historyIndex + 1);
        this.state.history.push(snapshot);
        if (this.state.history.length > this.state.maxHistory) {
            this.state.history.shift();
        }
        this.state.historyIndex = this.state.history.length - 1;
        this.saveAllMaps();
    },

    // Undo
    undo() {
        if (this.state.historyIndex > 0) {
            this.state.historyIndex--;
            this.state.maps = JSON.parse(this.state.history[this.state.historyIndex]);
            this.render();
            this.saveAllMaps();
        }
    },

    // Redo
    redo() {
        if (this.state.historyIndex < this.state.history.length - 1) {
            this.state.historyIndex++;
            this.state.maps = JSON.parse(this.state.history[this.state.historyIndex]);
            this.render();
            this.saveAllMaps();
        }
    },

    // Save map index to localStorage
    saveMapIndex() {
        const index = {
            activeMapId: this.state.activeMapId,
            maps: this.state.maps.map(m => ({ id: m.id, name: m.name }))
        };
        localStorage.setItem('kavram-haritasi-index', JSON.stringify(index));
    },

    // Save individual map to localStorage
    saveMap(map) {
        localStorage.setItem('kavram-haritasi-map-' + map.id, JSON.stringify(map));
    },

    // Save all maps
    saveAllMaps() {
        this.saveMapIndex();
        this.state.maps.forEach(map => this.saveMap(map));
    },

    // Load map from localStorage
    loadMap(mapId) {
        const data = localStorage.getItem('kavram-haritasi-map-' + mapId);
        if (data) {
            return JSON.parse(data);
        }
        return null;
    },

    // Delete map from localStorage
    deleteMapFromStorage(mapId) {
        localStorage.removeItem('kavram-haritasi-map-' + mapId);
    },

    // Load all maps from localStorage
    loadFromLocalStorage() {
        const indexData = localStorage.getItem('kavram-haritasi-index');

        if (indexData) {
            const index = JSON.parse(indexData);
            this.state.activeMapId = index.activeMapId;

            // Load each map
            this.state.maps = [];
            index.maps.forEach(mapInfo => {
                const map = this.loadMap(mapInfo.id);
                if (map) {
                    this.state.maps.push(map);
                }
            });
        }

        if (this.state.maps.length === 0) {
            this.createNewMap('Yeni Harita');
        }

        if (!this.state.activeMapId && this.state.maps.length > 0) {
            this.state.activeMapId = this.state.maps[0].id;
        }

        this.saveToHistory();
    },

    // Create new map
    createNewMap(name = 'Yeni Harita') {
        const map = {
            id: this.generateId(),
            name: name,
            nodes: [],
            edges: [],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
        this.state.maps.push(map);
        this.state.activeMapId = map.id;
        this.saveToHistory();
        this.render();
        return map;
    },

    // Delete map
    deleteMap(mapId) {
        if (this.state.maps.length <= 1) return;
        const index = this.state.maps.findIndex(m => m.id === mapId);
        this.state.maps.splice(index, 1);
        this.deleteMapFromStorage(mapId);
        if (this.state.activeMapId === mapId) {
            this.state.activeMapId = this.state.maps[0].id;
        }
        this.saveToHistory();
        this.render();
    },

    // Add node
    addNode(x, y, text = 'Yeni Düğüm') {
        const map = this.getCurrentMap();
        if (!map) return;

        const node = {
            id: this.generateId(),
            x: x,
            y: y,
            text: text,
            bgColor: '#0f3460',
            textColor: '#ffffff',
            shape: 'rectangle',
            notes: ''
        };
        map.nodes.push(node);
        map.updatedAt = new Date().toISOString();
        this.saveToHistory();
        this.render();
        this.selectNode(node.id);
        return node;
    },

    // Delete node
    deleteNode(nodeId) {
        const map = this.getCurrentMap();
        if (!map) return;

        map.nodes = map.nodes.filter(n => n.id !== nodeId);
        map.edges = map.edges.filter(e => e.from !== nodeId && e.to !== nodeId);
        map.updatedAt = new Date().toISOString();

        if (this.state.selectedNodeId === nodeId) {
            this.state.selectedNodeId = null;
        }
        this.saveToHistory();
        this.render();
    },

    // Add edge
    addEdge(fromId, toId) {
        const map = this.getCurrentMap();
        if (!map) return;
        if (fromId === toId) return;

        // Check if edge already exists
        const exists = map.edges.some(e =>
            (e.from === fromId && e.to === toId) ||
            (e.from === toId && e.to === fromId)
        );
        if (exists) return;

        const edge = {
            id: this.generateId(),
            from: fromId,
            to: toId,
            label: ''
        };
        map.edges.push(edge);
        map.updatedAt = new Date().toISOString();
        this.saveToHistory();
        this.render();
        return edge;
    },

    // Delete edge
    deleteEdge(edgeId) {
        const map = this.getCurrentMap();
        if (!map) return;

        map.edges = map.edges.filter(e => e.id !== edgeId);
        map.updatedAt = new Date().toISOString();
        if (this.state.selectedEdgeId === edgeId) {
            this.state.selectedEdgeId = null;
        }
        this.saveToHistory();
        this.render();
    },

    // Select node
    selectNode(nodeId) {
        this.state.selectedNodeId = nodeId;
        this.state.selectedEdgeId = null;
        this.render();
        this.updatePropertiesPanel();
    },

    // Select edge
    selectEdge(edgeId) {
        this.state.selectedEdgeId = edgeId;
        this.state.selectedNodeId = null;
        this.render();
        this.updatePropertiesPanel();
    },

    // Update properties panel
    updatePropertiesPanel() {
        const { nodeProperties, edgeProperties, noSelection } = this.elements;
        if (!nodeProperties) return;

        if (this.state.selectedNodeId) {
            const map = this.getCurrentMap();
            const node = map?.nodes.find(n => n.id === this.state.selectedNodeId);
            if (node) {
                nodeProperties.style.display = 'block';
                edgeProperties.style.display = 'none';
                noSelection.style.display = 'none';

                document.getElementById('mindmap-prop-text').value = node.text;
                document.getElementById('mindmap-prop-shape').value = node.shape;
                document.getElementById('mindmap-prop-bg-color').value = node.bgColor;
                document.getElementById('mindmap-prop-text-color').value = node.textColor;
                document.getElementById('mindmap-prop-notes').value = node.notes || '';
            }
        } else if (this.state.selectedEdgeId) {
            const map = this.getCurrentMap();
            const edge = map?.edges.find(e => e.id === this.state.selectedEdgeId);
            if (edge) {
                nodeProperties.style.display = 'none';
                edgeProperties.style.display = 'block';
                noSelection.style.display = 'none';

                document.getElementById('mindmap-prop-edge-label').value = edge.label || '';
            }
        } else {
            nodeProperties.style.display = 'none';
            edgeProperties.style.display = 'none';
            noSelection.style.display = 'block';
        }
    },

    // Render everything
    render() {
        this.renderMapList();
        this.renderCanvas();
        this.updateZoomIndicator();
    },

    // Render map list
    renderMapList() {
        const { mapList } = this.elements;
        if (!mapList) return;

        mapList.innerHTML = '';
        this.state.maps.forEach(map => {
            const item = document.createElement('div');
            item.className = 'mindmap-map-item' + (map.id === this.state.activeMapId ? ' active' : '');
            item.innerHTML = `
                <span class="mindmap-map-name" data-map-id="${map.id}">${this.escapeHtml(map.name)}</span>
                <input type="text" class="mindmap-map-name-input" value="${this.escapeHtml(map.name)}" data-map-id="${map.id}" style="display: none;">
                <button class="mindmap-edit-map" data-map-id="${map.id}" title="Düzenle">&#9998;</button>
                <button class="mindmap-delete-map" data-map-id="${map.id}" title="Sil">&times;</button>
            `;
            item.addEventListener('click', (e) => {
                if (e.target.tagName !== 'BUTTON' && e.target.tagName !== 'INPUT') {
                    this.state.activeMapId = map.id;
                    this.state.selectedNodeId = null;
                    this.state.selectedEdgeId = null;
                    this.render();
                    this.updatePropertiesPanel();
                }
            });
            mapList.appendChild(item);
        });

        // Edit button handlers
        mapList.querySelectorAll('.mindmap-edit-map').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const mapId = e.target.dataset.mapId;
                const item = e.target.closest('.mindmap-map-item');
                const span = item.querySelector('.mindmap-map-name');
                const input = item.querySelector('.mindmap-map-name-input');

                span.style.display = 'none';
                input.style.display = 'block';
                input.focus();
                input.select();
            });
        });

        // Map name input handlers
        mapList.querySelectorAll('.mindmap-map-name-input').forEach(input => {
            const finishEdit = (save) => {
                const mapId = input.dataset.mapId;
                const item = input.closest('.mindmap-map-item');
                const span = item.querySelector('.mindmap-map-name');

                if (save && input.value.trim()) {
                    const map = this.state.maps.find(m => m.id === mapId);
                    if (map) {
                        map.name = input.value.trim();
                        map.updatedAt = new Date().toISOString();
                        span.textContent = map.name;
                        this.saveToHistory();
                    }
                } else {
                    input.value = span.textContent;
                }

                input.style.display = 'none';
                span.style.display = 'block';
            };

            input.addEventListener('blur', () => finishEdit(true));
            input.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    finishEdit(true);
                } else if (e.key === 'Escape') {
                    e.preventDefault();
                    finishEdit(false);
                }
            });
            input.addEventListener('click', (e) => e.stopPropagation());
        });

        // Delete map handlers
        mapList.querySelectorAll('.mindmap-delete-map').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (this.state.maps.length > 1) {
                    const mapId = e.target.dataset.mapId;
                    const map = this.state.maps.find(m => m.id === mapId);
                    if (map) {
                        App.showConfirm(`"${map.name}" haritasını silmek istediğinize emin misiniz?`, () => {
                            this.deleteMap(mapId);
                        });
                    }
                }
            });
        });
    },

    // Render canvas
    renderCanvas() {
        const { canvas, canvasGroup, nodesGroup, edgesGroup } = this.elements;
        const map = this.getCurrentMap();
        if (!map || !nodesGroup) return;

        // Clear
        nodesGroup.innerHTML = '';
        edgesGroup.innerHTML = '';

        // Update transform
        canvasGroup.setAttribute('transform',
            `translate(${this.state.panX}, ${this.state.panY}) scale(${this.state.zoom})`);

        // Render edges
        map.edges.forEach(edge => {
            const fromNode = map.nodes.find(n => n.id === edge.from);
            const toNode = map.nodes.find(n => n.id === edge.to);
            if (!fromNode || !toNode) return;

            const gap = 8;
            const arrowGap = 12;

            const startPoint = this.getEdgePoint(fromNode, toNode.x, toNode.y, gap);
            const endPoint = this.getEdgePoint(toNode, fromNode.x, fromNode.y, gap + arrowGap);

            const startX = startPoint.x;
            const startY = startPoint.y;
            const endX = endPoint.x;
            const endY = endPoint.y;

            const midX = (fromNode.x + toNode.x) / 2;
            const midY = (fromNode.y + toNode.y) / 2;

            const isSelected = this.state.selectedEdgeId === edge.id;
            const color = isSelected ? '#e94560' : '#0f3460';

            // Invisible wider path for easier clicking
            const hitArea = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            hitArea.setAttribute('d', `M ${startX} ${startY} L ${endX} ${endY}`);
            hitArea.setAttribute('stroke', 'transparent');
            hitArea.setAttribute('stroke-width', '15');
            hitArea.setAttribute('fill', 'none');
            hitArea.style.cursor = 'pointer';

            hitArea.addEventListener('click', (e) => {
                e.stopPropagation();
                this.selectEdge(edge.id);
            });

            hitArea.addEventListener('contextmenu', (e) => {
                e.preventDefault();
                e.stopPropagation();
                this.selectEdge(edge.id);
                this.showEdgeContextMenu(e, edge.id);
            });

            edgesGroup.appendChild(hitArea);

            // Visible path
            const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            path.setAttribute('d', `M ${startX} ${startY} L ${endX} ${endY}`);
            path.setAttribute('class', 'mindmap-edge');
            path.setAttribute('data-edge-id', edge.id);
            path.setAttribute('stroke', color);
            path.setAttribute('stroke-width', '2');
            path.setAttribute('fill', 'none');
            path.setAttribute('marker-end', isSelected ? 'url(#mindmap-arrowhead-selected)' : 'url(#mindmap-arrowhead)');
            path.setAttribute('pointer-events', 'none');

            edgesGroup.appendChild(path);

            // Edge label
            if (edge.label) {
                const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
                text.setAttribute('x', midX);
                text.setAttribute('y', midY - 8);
                text.setAttribute('class', 'mindmap-edge-label');
                text.textContent = edge.label;
                edgesGroup.appendChild(text);
            }
        });

        // Render nodes
        map.nodes.forEach(node => {
            const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
            g.setAttribute('class', 'mindmap-node' + (this.state.selectedNodeId === node.id ? ' selected' : ''));
            g.setAttribute('data-node-id', node.id);
            g.setAttribute('transform', `translate(${node.x}, ${node.y})`);

            // Get node dimensions
            const { width, height } = this.getNodeDimensions(node);

            // Shape
            let shape;
            if (node.shape === 'ellipse' || node.shape === 'circle') {
                shape = document.createElementNS('http://www.w3.org/2000/svg', 'ellipse');
                const rx = node.shape === 'circle' ? Math.max(width, height) / 2 : width / 2;
                const ry = node.shape === 'circle' ? Math.max(width, height) / 2 : height / 2;
                shape.setAttribute('rx', rx);
                shape.setAttribute('ry', ry);
            } else {
                shape = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
                shape.setAttribute('x', -width / 2);
                shape.setAttribute('y', -height / 2);
                shape.setAttribute('width', width);
                shape.setAttribute('height', height);
                shape.setAttribute('rx', 6);
            }
            shape.setAttribute('class', 'mindmap-node-shape');
            shape.setAttribute('fill', node.bgColor);
            g.appendChild(shape);

            // Text
            const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
            text.setAttribute('class', 'mindmap-node-text');
            text.setAttribute('fill', node.textColor);
            text.textContent = node.text;
            g.appendChild(text);

            // Note indicator
            if (node.notes) {
                const noteIndicator = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
                noteIndicator.setAttribute('cx', width / 2 - 5);
                noteIndicator.setAttribute('cy', -height / 2 + 5);
                noteIndicator.setAttribute('r', 5);
                noteIndicator.setAttribute('fill', '#e94560');
                g.appendChild(noteIndicator);
            }

            // Event handlers
            g.addEventListener('mousedown', (e) => {
                if (e.button === 0) {
                    if (e.shiftKey || this.state.connectMode) {
                        if (this.state.connectFromId && this.state.connectFromId !== node.id) {
                            this.addEdge(this.state.connectFromId, node.id);
                            this.state.connectFromId = null;
                            this.state.connectMode = false;
                            document.getElementById('mindmap-connect-btn')?.classList.remove('active');
                        } else {
                            this.state.connectFromId = node.id;
                        }
                    } else {
                        // Check for double-click
                        const now = Date.now();
                        if (this.state.lastClickNodeId === node.id && (now - this.state.lastClickTime) < 400) {
                            this.startInlineEdit(node.id);
                            this.state.lastClickTime = 0;
                            this.state.lastClickNodeId = null;
                        } else {
                            this.state.lastClickTime = now;
                            this.state.lastClickNodeId = node.id;
                            this.selectNode(node.id);
                            this.state.isDragging = true;
                            const point = this.getSvgPoint(e);
                            this.state.dragOffset = {
                                x: point.x - node.x,
                                y: point.y - node.y
                            };
                        }
                    }
                    e.stopPropagation();
                }
            });

            g.addEventListener('mouseenter', () => {
                if (node.notes) {
                    this.showTooltip(node.notes, node.x, node.y - 60);
                }
            });

            g.addEventListener('mouseleave', () => {
                this.hideTooltip();
            });

            nodesGroup.appendChild(g);
        });
    },

    // Get SVG point from mouse event
    getSvgPoint(e) {
        const { canvas } = this.elements;
        const rect = canvas.getBoundingClientRect();
        return {
            x: (e.clientX - rect.left - this.state.panX) / this.state.zoom,
            y: (e.clientY - rect.top - this.state.panY) / this.state.zoom
        };
    },

    // Update zoom indicator
    updateZoomIndicator() {
        const { zoomIndicator } = this.elements;
        if (zoomIndicator) {
            zoomIndicator.textContent = Math.round(this.state.zoom * 100) + '%';
        }
    },

    // Calculate node dimensions based on text
    getNodeDimensions(node) {
        const { canvas } = this.elements;
        const tempText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        tempText.setAttribute('font-size', '14px');
        tempText.setAttribute('font-family', '-apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif');
        tempText.textContent = node.text;
        canvas.appendChild(tempText);
        const bbox = tempText.getBBox();
        canvas.removeChild(tempText);

        const paddingX = 24;
        const paddingY = 16;
        const minWidth = 80;
        const minHeight = 40;
        const width = Math.max(bbox.width + paddingX * 2, minWidth);
        const height = Math.max(bbox.height + paddingY * 2, minHeight);

        return { width, height };
    },

    // Calculate edge endpoint on node boundary
    getEdgePoint(node, targetX, targetY, gap = 8) {
        const { width, height } = this.getNodeDimensions(node);

        const dx = targetX - node.x;
        const dy = targetY - node.y;
        const angle = Math.atan2(dy, dx);

        let x, y;

        if (node.shape === 'circle') {
            const radius = Math.max(width, height) / 2 + gap;
            x = node.x + Math.cos(angle) * radius;
            y = node.y + Math.sin(angle) * radius;
        } else if (node.shape === 'ellipse') {
            const rx = width / 2 + gap;
            const ry = height / 2 + gap;
            const r = (rx * ry) / Math.sqrt(Math.pow(ry * Math.cos(angle), 2) + Math.pow(rx * Math.sin(angle), 2));
            x = node.x + Math.cos(angle) * r;
            y = node.y + Math.sin(angle) * r;
        } else {
            const hw = width / 2 + gap;
            const hh = height / 2 + gap;

            const absCos = Math.abs(Math.cos(angle));
            const absSin = Math.abs(Math.sin(angle));

            let dist;
            if (hw * absSin <= hh * absCos) {
                dist = hw / absCos;
            } else {
                dist = hh / absSin;
            }

            x = node.x + Math.cos(angle) * dist;
            y = node.y + Math.sin(angle) * dist;
        }

        return { x, y };
    },

    // Show tooltip
    showTooltip(text, x, y) {
        const { tooltip } = this.elements;
        if (!tooltip) return;
        tooltip.textContent = text;
        tooltip.style.left = (x * this.state.zoom + this.state.panX + 220) + 'px';
        tooltip.style.top = (y * this.state.zoom + this.state.panY + 49) + 'px';
        tooltip.classList.add('visible');
    },

    // Hide tooltip
    hideTooltip() {
        const { tooltip } = this.elements;
        if (tooltip) {
            tooltip.classList.remove('visible');
        }
    },

    // Start inline editing
    startInlineEdit(nodeId) {
        const map = this.getCurrentMap();
        const node = map?.nodes.find(n => n.id === nodeId);
        if (!node) return;

        const { canvas, inlineEditor } = this.elements;
        this.state.editingNodeId = nodeId;

        const rect = canvas.getBoundingClientRect();
        const x = node.x * this.state.zoom + this.state.panX + rect.left;
        const y = node.y * this.state.zoom + this.state.panY + rect.top;

        inlineEditor.style.left = x + 'px';
        inlineEditor.style.top = y + 'px';
        inlineEditor.style.display = 'block';
        inlineEditor.value = node.text;
        inlineEditor.focus();
        inlineEditor.select();
    },

    // Finish inline editing
    finishInlineEdit(save = true) {
        if (!this.state.editingNodeId) return;

        const { inlineEditor } = this.elements;

        if (save) {
            const map = this.getCurrentMap();
            const node = map?.nodes.find(n => n.id === this.state.editingNodeId);
            if (node && inlineEditor.value.trim()) {
                node.text = inlineEditor.value.trim();
                map.updatedAt = new Date().toISOString();
                this.saveToHistory();
                this.render();
                this.updatePropertiesPanel();
            }
        }

        this.state.editingNodeId = null;
        inlineEditor.style.display = 'none';
    },

    // Show context menu
    showContextMenu(e, nodeId = null) {
        const { contextMenu, edgeContextMenu } = this.elements;
        e.preventDefault();
        contextMenu.style.left = e.clientX + 'px';
        contextMenu.style.top = e.clientY + 'px';
        contextMenu.classList.add('visible');
        contextMenu.dataset.nodeId = nodeId || '';
        contextMenu.dataset.x = e.clientX;
        contextMenu.dataset.y = e.clientY;

        const editItem = contextMenu.querySelector('[data-action="edit-node"]');
        const duplicateItem = contextMenu.querySelector('[data-action="duplicate-node"]');
        const deleteItem = contextMenu.querySelector('[data-action="delete-node"]');
        const connectItem = contextMenu.querySelector('[data-action="connect-from"]');

        const display = nodeId ? 'block' : 'none';
        if (editItem) editItem.style.display = display;
        if (duplicateItem) duplicateItem.style.display = display;
        if (deleteItem) deleteItem.style.display = display;
        if (connectItem) connectItem.style.display = display;

        edgeContextMenu.classList.remove('visible');
    },

    // Show edge context menu
    showEdgeContextMenu(e, edgeId) {
        const { contextMenu, edgeContextMenu } = this.elements;
        e.preventDefault();
        edgeContextMenu.style.left = e.clientX + 'px';
        edgeContextMenu.style.top = e.clientY + 'px';
        edgeContextMenu.classList.add('visible');
        edgeContextMenu.dataset.edgeId = edgeId;

        contextMenu.classList.remove('visible');
    },

    // Hide context menu
    hideContextMenu() {
        const { contextMenu, edgeContextMenu } = this.elements;
        if (contextMenu) contextMenu.classList.remove('visible');
        if (edgeContextMenu) edgeContextMenu.classList.remove('visible');
    },

    // Search
    search(query) {
        const { searchResults } = this.elements;
        if (!query) {
            searchResults.classList.remove('visible');
            return;
        }

        const results = [];
        const lowerQuery = query.toLowerCase();

        this.state.maps.forEach(map => {
            map.nodes.forEach(node => {
                if (node.text.toLowerCase().includes(lowerQuery) ||
                    (node.notes && node.notes.toLowerCase().includes(lowerQuery))) {
                    results.push({
                        mapId: map.id,
                        mapName: map.name,
                        node: node
                    });
                }
            });
        });

        if (results.length > 0) {
            searchResults.innerHTML = results.map(r => `
                <div class="mindmap-search-result-item" data-map-id="${r.mapId}" data-node-id="${r.node.id}">
                    <strong>${this.escapeHtml(r.node.text)}</strong>
                    <div style="font-size: 11px; color: #888;">${this.escapeHtml(r.mapName)}</div>
                </div>
            `).join('');
            searchResults.classList.add('visible');
        } else {
            searchResults.innerHTML = '<div class="mindmap-search-result-item">Sonuç bulunamadı</div>';
            searchResults.classList.add('visible');
        }
    },

    // Download current map as JSON
    downloadCurrentMap() {
        const map = this.getCurrentMap();
        if (!map) {
            App.showToast('Kaydedilecek harita yok!', 'error');
            return;
        }

        try {
            const json = JSON.stringify(map, null, 2);
            const blob = new Blob([json], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = this.sanitizeFilename(map.name) + '.json';
            a.style.display = 'none';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            App.showToast('Harita kaydedildi: ' + map.name + '.json', 'success');
        } catch (e) {
            console.error('Kaydetme hatası:', e);
            App.showToast('Kaydetme başarısız: ' + e.message, 'error');
        }
    },

    // Import from JSON
    importFromJson(jsonStr) {
        try {
            const data = JSON.parse(jsonStr);

            if (data.maps && Array.isArray(data.maps)) {
                this.state.maps = data.maps;
                this.state.activeMapId = data.activeMapId || this.state.maps[0]?.id;
            } else if (data.nodes && Array.isArray(data.nodes)) {
                data.id = data.id || this.generateId();
                data.name = data.name || 'Imported Map';
                this.state.maps.push(data);
                this.state.activeMapId = data.id;
            } else {
                return false;
            }

            this.state.selectedNodeId = null;
            this.state.selectedEdgeId = null;
            this.saveToHistory();
            this.render();
            this.updatePropertiesPanel();
            return true;
        } catch (e) {
            console.error('Import error:', e);
        }
        return false;
    },

    // Sanitize filename
    sanitizeFilename(name) {
        return name.replace(/[^a-z0-9_\-]/gi, '_').toLowerCase();
    },

    // Escape HTML
    escapeHtml(str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    },

    // Bind all events
    bindEvents() {
        const { canvas, canvasGroup, contextMenu, edgeContextMenu, searchInput, searchResults, inlineEditor } = this.elements;

        // Canvas events
        canvas.addEventListener('mousedown', (e) => {
            if (this.state.editingNodeId && e.target !== inlineEditor) {
                this.finishInlineEdit(true);
            }

            if (e.target === canvas || e.target === canvasGroup) {
                this.state.isPanning = true;
                this.state.lastPanPoint = { x: e.clientX, y: e.clientY };
                this.state.selectedNodeId = null;
                this.state.selectedEdgeId = null;
                this.updatePropertiesPanel();
                this.render();
            }
        });

        canvas.addEventListener('mousemove', (e) => {
            if (this.state.isDragging && this.state.selectedNodeId) {
                const map = this.getCurrentMap();
                const node = map?.nodes.find(n => n.id === this.state.selectedNodeId);
                if (node) {
                    const point = this.getSvgPoint(e);
                    node.x = point.x - this.state.dragOffset.x;
                    node.y = point.y - this.state.dragOffset.y;
                    this.render();
                }
            } else if (this.state.isPanning) {
                const dx = e.clientX - this.state.lastPanPoint.x;
                const dy = e.clientY - this.state.lastPanPoint.y;
                this.state.panX += dx;
                this.state.panY += dy;
                this.state.lastPanPoint = { x: e.clientX, y: e.clientY };
                this.render();
            }
        });

        canvas.addEventListener('mouseup', () => {
            if (this.state.isDragging) {
                this.saveToHistory();
            }
            this.state.isDragging = false;
            this.state.isPanning = false;
        });

        canvas.addEventListener('mouseleave', () => {
            this.state.isDragging = false;
            this.state.isPanning = false;
        });

        canvas.addEventListener('dblclick', (e) => {
            if (e.target === canvas || e.target.id === 'mindmap-canvas-group') {
                const point = this.getSvgPoint(e);
                this.addNode(point.x, point.y);
            }
        });

        canvas.addEventListener('wheel', (e) => {
            e.preventDefault();
            const delta = e.deltaY > 0 ? 0.9 : 1.1;
            const newZoom = Math.max(0.1, Math.min(3, this.state.zoom * delta));

            const rect = canvas.getBoundingClientRect();
            const mouseX = e.clientX - rect.left;
            const mouseY = e.clientY - rect.top;

            this.state.panX = mouseX - (mouseX - this.state.panX) * (newZoom / this.state.zoom);
            this.state.panY = mouseY - (mouseY - this.state.panY) * (newZoom / this.state.zoom);
            this.state.zoom = newZoom;

            this.render();
        });

        canvas.addEventListener('contextmenu', (e) => {
            const nodeEl = e.target.closest('.mindmap-node');
            this.showContextMenu(e, nodeEl?.dataset.nodeId);
        });

        // Context menu actions
        contextMenu.addEventListener('click', (e) => {
            const action = e.target.dataset.action;
            const nodeId = contextMenu.dataset.nodeId;
            const x = parseInt(contextMenu.dataset.x);
            const y = parseInt(contextMenu.dataset.y);

            if (action === 'add-node') {
                const point = this.getSvgPoint({ clientX: x, clientY: y });
                this.addNode(point.x, point.y);
            } else if (action === 'edit-node' && nodeId) {
                this.selectNode(nodeId);
                this.startInlineEdit(nodeId);
            } else if (action === 'duplicate-node' && nodeId) {
                const map = this.getCurrentMap();
                const node = map?.nodes.find(n => n.id === nodeId);
                if (node) {
                    const newNode = this.addNode(node.x + 30, node.y + 30, node.text);
                    newNode.bgColor = node.bgColor;
                    newNode.textColor = node.textColor;
                    newNode.shape = node.shape;
                    newNode.notes = node.notes;
                    this.render();
                }
            } else if (action === 'delete-node' && nodeId) {
                this.deleteNode(nodeId);
            } else if (action === 'connect-from' && nodeId) {
                this.state.connectFromId = nodeId;
                this.state.connectMode = true;
                document.getElementById('mindmap-connect-btn')?.classList.add('active');
            }

            this.hideContextMenu();
        });

        // Edge context menu actions
        edgeContextMenu.addEventListener('click', (e) => {
            const action = e.target.dataset.action;
            const edgeId = edgeContextMenu.dataset.edgeId;

            if (action === 'delete-edge' && edgeId) {
                this.deleteEdge(edgeId);
            }

            this.hideContextMenu();
        });

        // Close context menu on click outside
        document.addEventListener('click', (e) => {
            if (!contextMenu.contains(e.target) && !edgeContextMenu.contains(e.target)) {
                this.hideContextMenu();
            }
            if (!searchResults.contains(e.target) && e.target !== searchInput) {
                searchResults.classList.remove('visible');
            }
        });

        // Toolbar buttons
        document.getElementById('mindmap-add-node-btn')?.addEventListener('click', () => {
            const rect = canvas.getBoundingClientRect();
            const x = (rect.width / 2 - this.state.panX) / this.state.zoom;
            const y = (rect.height / 2 - this.state.panY) / this.state.zoom;
            this.addNode(x, y);
        });

        document.getElementById('mindmap-connect-btn')?.addEventListener('click', (e) => {
            this.state.connectMode = !this.state.connectMode;
            e.target.classList.toggle('active', this.state.connectMode);
            if (!this.state.connectMode) {
                this.state.connectFromId = null;
            }
        });

        document.getElementById('mindmap-undo-btn')?.addEventListener('click', () => this.undo());
        document.getElementById('mindmap-redo-btn')?.addEventListener('click', () => this.redo());
        document.getElementById('mindmap-save-btn')?.addEventListener('click', () => this.downloadCurrentMap());

        document.getElementById('mindmap-load-btn')?.addEventListener('click', () => {
            document.getElementById('mindmap-file-input')?.click();
        });

        document.getElementById('mindmap-file-input')?.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (evt) => {
                    if (this.importFromJson(evt.target.result)) {
                        App.showToast('Harita başarıyla yüklendi!', 'success');
                    } else {
                        App.showToast('Geçersiz dosya formatı!', 'error');
                    }
                };
                reader.readAsText(file);
            }
            e.target.value = '';
        });

        document.getElementById('mindmap-zoom-in-btn')?.addEventListener('click', () => {
            this.state.zoom = Math.min(3, this.state.zoom * 1.2);
            this.render();
        });

        document.getElementById('mindmap-zoom-out-btn')?.addEventListener('click', () => {
            this.state.zoom = Math.max(0.1, this.state.zoom / 1.2);
            this.render();
        });

        document.getElementById('mindmap-zoom-reset-btn')?.addEventListener('click', () => {
            this.state.zoom = 1;
            this.state.panX = 0;
            this.state.panY = 0;
            this.render();
        });

        // Search
        searchInput?.addEventListener('input', (e) => {
            this.search(e.target.value);
        });

        searchResults?.addEventListener('click', (e) => {
            const item = e.target.closest('.mindmap-search-result-item');
            if (item) {
                const mapId = item.dataset.mapId;
                const nodeId = item.dataset.nodeId;
                if (mapId && nodeId) {
                    this.state.activeMapId = mapId;
                    this.selectNode(nodeId);

                    const map = this.getCurrentMap();
                    const node = map?.nodes.find(n => n.id === nodeId);
                    if (node) {
                        const rect = canvas.getBoundingClientRect();
                        this.state.panX = rect.width / 2 - node.x * this.state.zoom;
                        this.state.panY = rect.height / 2 - node.y * this.state.zoom;
                    }

                    this.render();
                    searchResults.classList.remove('visible');
                    searchInput.value = '';
                }
            }
        });

        // Add map button
        document.getElementById('mindmap-add-map-btn')?.addEventListener('click', () => {
            this.createNewMap('Harita ' + (this.state.maps.length + 1));
        });

        // Property panel events
        document.getElementById('mindmap-prop-text')?.addEventListener('input', (e) => {
            const map = this.getCurrentMap();
            const node = map?.nodes.find(n => n.id === this.state.selectedNodeId);
            if (node) {
                node.text = e.target.value;
                this.render();
            }
        });

        document.getElementById('mindmap-prop-text')?.addEventListener('change', () => {
            this.saveToHistory();
        });

        document.getElementById('mindmap-prop-shape')?.addEventListener('change', (e) => {
            const map = this.getCurrentMap();
            const node = map?.nodes.find(n => n.id === this.state.selectedNodeId);
            if (node) {
                node.shape = e.target.value;
                this.saveToHistory();
                this.render();
            }
        });

        document.getElementById('mindmap-prop-bg-color')?.addEventListener('input', (e) => {
            const map = this.getCurrentMap();
            const node = map?.nodes.find(n => n.id === this.state.selectedNodeId);
            if (node) {
                node.bgColor = e.target.value;
                this.render();
            }
        });

        document.getElementById('mindmap-prop-bg-color')?.addEventListener('change', () => {
            this.saveToHistory();
        });

        document.getElementById('mindmap-prop-text-color')?.addEventListener('input', (e) => {
            const map = this.getCurrentMap();
            const node = map?.nodes.find(n => n.id === this.state.selectedNodeId);
            if (node) {
                node.textColor = e.target.value;
                this.render();
            }
        });

        document.getElementById('mindmap-prop-text-color')?.addEventListener('change', () => {
            this.saveToHistory();
        });

        document.getElementById('mindmap-prop-notes')?.addEventListener('input', (e) => {
            const map = this.getCurrentMap();
            const node = map?.nodes.find(n => n.id === this.state.selectedNodeId);
            if (node) {
                node.notes = e.target.value;
                this.render();
            }
        });

        document.getElementById('mindmap-prop-notes')?.addEventListener('change', () => {
            this.saveToHistory();
        });

        document.getElementById('mindmap-prop-edge-label')?.addEventListener('input', (e) => {
            const map = this.getCurrentMap();
            const edge = map?.edges.find(ed => ed.id === this.state.selectedEdgeId);
            if (edge) {
                edge.label = e.target.value;
                this.render();
            }
        });

        document.getElementById('mindmap-prop-edge-label')?.addEventListener('change', () => {
            this.saveToHistory();
        });

        // Inline editor events
        inlineEditor?.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                this.finishInlineEdit(true);
            } else if (e.key === 'Escape') {
                e.preventDefault();
                this.finishInlineEdit(false);
            }
            e.stopPropagation();
        });

        inlineEditor?.addEventListener('blur', () => {
            this.finishInlineEdit(true);
        });
    },

    // Render HTML for the mindmap page
    render_page() {
        return `
            <div class="mindmap-container">
                <div class="mindmap-toolbar">
                    <button id="mindmap-add-node-btn" class="mindmap-toolbar-btn" title="Yeni Düğüm (Çift tıkla)">+ Düğüm</button>
                    <button id="mindmap-connect-btn" class="mindmap-toolbar-btn" title="Bağlantı Modu (Shift+Tık)">Bağlantı</button>
                    <div class="mindmap-toolbar-separator"></div>
                    <button id="mindmap-undo-btn" class="mindmap-toolbar-btn" title="Geri Al (Ctrl+Z)">&#8630; Geri</button>
                    <button id="mindmap-redo-btn" class="mindmap-toolbar-btn" title="İleri Al (Ctrl+Y)">&#8631; İleri</button>
                    <div class="mindmap-toolbar-separator"></div>
                    <button id="mindmap-save-btn" class="mindmap-toolbar-btn" title="JSON Kaydet (Ctrl+S)">Kaydet</button>
                    <button id="mindmap-load-btn" class="mindmap-toolbar-btn" title="JSON Yükle">Yükle</button>
                    <div class="mindmap-toolbar-separator"></div>
                    <button id="mindmap-zoom-in-btn" class="mindmap-toolbar-btn" title="Yakınlaştır">+</button>
                    <button id="mindmap-zoom-out-btn" class="mindmap-toolbar-btn" title="Uzaklaştır">-</button>
                    <button id="mindmap-zoom-reset-btn" class="mindmap-toolbar-btn" title="Sıfırla">100%</button>
                    <div class="mindmap-toolbar-separator"></div>
                    <input type="text" id="mindmap-search-input" class="mindmap-search-input" placeholder="Ara... (Ctrl+F)">
                </div>

                <div class="mindmap-main">
                    <div class="mindmap-sidebar">
                        <div class="mindmap-sidebar-section">
                            <h3>Haritalar</h3>
                            <div class="mindmap-map-list" id="mindmap-map-list"></div>
                            <button class="mindmap-add-map-btn" id="mindmap-add-map-btn">+ Yeni Harita</button>
                        </div>
                        <div class="mindmap-sidebar-section mindmap-properties-panel">
                            <h3>Özellikler</h3>
                            <div id="mindmap-node-properties" style="display: none;">
                                <div class="mindmap-property-group">
                                    <label>Metin</label>
                                    <input type="text" id="mindmap-prop-text">
                                </div>
                                <div class="mindmap-property-group">
                                    <label>Şekil</label>
                                    <select id="mindmap-prop-shape">
                                        <option value="rectangle">Dikdörtgen</option>
                                        <option value="ellipse">Elips</option>
                                        <option value="circle">Daire</option>
                                    </select>
                                </div>
                                <div class="mindmap-property-group mindmap-color-row">
                                    <div>
                                        <label>Arka Plan</label>
                                        <input type="color" id="mindmap-prop-bg-color" value="#0f3460">
                                    </div>
                                    <div>
                                        <label>Yazı Rengi</label>
                                        <input type="color" id="mindmap-prop-text-color" value="#ffffff">
                                    </div>
                                </div>
                                <div class="mindmap-property-group">
                                    <label>Notlar</label>
                                    <textarea id="mindmap-prop-notes" placeholder="Bu düğüm için notlar..."></textarea>
                                </div>
                            </div>
                            <div id="mindmap-edge-properties" style="display: none;">
                                <div class="mindmap-property-group">
                                    <label>Bağlantı Etiketi</label>
                                    <input type="text" id="mindmap-prop-edge-label">
                                </div>
                            </div>
                            <div id="mindmap-no-selection" style="color: #888; font-size: 13px;">
                                Özelliklerini görmek için bir düğüm seçin.
                            </div>
                        </div>
                    </div>

                    <div class="mindmap-canvas-container">
                        <svg id="mindmap-canvas">
                            <defs>
                                <marker id="mindmap-arrowhead" markerWidth="12" markerHeight="12" refX="10" refY="6" orient="auto-start-reverse">
                                    <path d="M 0 0 L 12 6 L 0 12 z" fill="#0f3460" />
                                </marker>
                                <marker id="mindmap-arrowhead-selected" markerWidth="12" markerHeight="12" refX="10" refY="6" orient="auto-start-reverse">
                                    <path d="M 0 0 L 12 6 L 0 12 z" fill="#e94560" />
                                </marker>
                            </defs>
                            <g id="mindmap-canvas-group">
                                <g id="mindmap-edges-group"></g>
                                <g id="mindmap-nodes-group"></g>
                            </g>
                        </svg>
                        <div class="mindmap-zoom-indicator" id="mindmap-zoom-indicator">100%</div>
                    </div>
                </div>

                <div class="mindmap-context-menu" id="mindmap-context-menu">
                    <div class="mindmap-context-menu-item" data-action="add-node">+ Yeni Düğüm</div>
                    <div class="mindmap-context-menu-separator"></div>
                    <div class="mindmap-context-menu-item" data-action="edit-node">Düzenle</div>
                    <div class="mindmap-context-menu-item" data-action="duplicate-node">Kopyala</div>
                    <div class="mindmap-context-menu-item" data-action="delete-node">Sil</div>
                    <div class="mindmap-context-menu-separator"></div>
                    <div class="mindmap-context-menu-item" data-action="connect-from">Buradan Bağla</div>
                </div>

                <div class="mindmap-context-menu" id="mindmap-edge-context-menu">
                    <div class="mindmap-context-menu-item" data-action="delete-edge">Bağlantıyı Sil</div>
                </div>

                <div class="mindmap-search-results" id="mindmap-search-results"></div>

                <div class="mindmap-tooltip" id="mindmap-tooltip"></div>

                <input type="text" class="mindmap-inline-editor" id="mindmap-inline-editor" style="display: none;">

                <input type="file" id="mindmap-file-input" accept=".json" style="display: none;">
            </div>
        `;
    }
};
