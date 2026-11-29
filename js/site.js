(function () {
    'use strict';

    const root = document.documentElement;
    const qs = (sel) => document.querySelector(sel);

    // ===== 1. Mobile & Keyboard Navigation =====
    const mainNav = qs('#mainNav');
    const navToggle = qs('#navToggle');
    const navLinks = qs('#navLinks');
    const mobileMQ = window.matchMedia('(max-width: 1120px)');

    function syncMenu() {
        if (!navLinks || !navToggle) return;
        if (mobileMQ.matches) {
            navLinks.hidden = true;
            navToggle.setAttribute('aria-expanded', 'false');
            navToggle.setAttribute('aria-label', 'Άνοιγμα μενού');
        } else {
            navLinks.hidden = false;
            navToggle.setAttribute('aria-expanded', 'false');
        }
    }

    function closeMenu(restoreFocus) {
        if (!navLinks || !navToggle || !mobileMQ.matches || navLinks.hidden) return;
        navLinks.hidden = true;
        navToggle.setAttribute('aria-expanded', 'false');
        navToggle.setAttribute('aria-label', 'Άνοιγμα μενού');
        if (restoreFocus) navToggle.focus();
    }

    if (navToggle && navLinks) {
        syncMenu();
        if (typeof mobileMQ.addEventListener === 'function') {
            mobileMQ.addEventListener('change', syncMenu);
        } else if (typeof mobileMQ.addListener === 'function') {
            mobileMQ.addListener(syncMenu);
        }

        navToggle.addEventListener('click', () => {
            const open = navLinks.hidden;
            navLinks.hidden = !open;
            navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
            navToggle.setAttribute('aria-label', open ? 'Κλείσιμο μενού' : 'Άνοιγμα μενού');
        });

        navLinks.addEventListener('click', (e) => {
            if (mobileMQ.matches && e.target.closest('a')) {
                closeMenu(false);
            }
        });

        document.addEventListener('click', (e) => {
            if (mobileMQ.matches && mainNav && !mainNav.contains(e.target)) {
                closeMenu(false);
            }
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && mobileMQ.matches && !navLinks.hidden) {
                closeMenu(true);
            }
        });
    }

    // ===== 2. Greek Accent-Insensitive Normalization & Filtering =====
    function normalizeGreek(str) {
        return (str || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .replace(/ς/g, 'σ');
    }

    const filterInput = qs('#filterInput');
    const filterCount = qs('#filterCount');
    if (filterInput) {
        const items = Array.from(document.querySelectorAll('[data-filter-item]'));
        function runFilter() {
            const q = normalizeGreek(filterInput.value.trim());
            let shown = 0;
            items.forEach((el) => {
                const hay = normalizeGreek(el.dataset.search || el.textContent);
                const match = !q || hay.includes(q);
                el.hidden = !match;
                if (match) shown++;
            });
            if (filterCount) {
                filterCount.textContent = shown > 0
                    ? `${shown} από ${items.length} αποτελέσματα`
                    : 'Δεν βρέθηκαν αποτελέσματα.';
            }
        }
        filterInput.addEventListener('input', runFilter);
        runFilter();
    }

    // View toggle for Monasteries & Sketes
    const viewCardsBtn = qs('#viewCardsBtn');
    const viewCompactBtn = qs('#viewCompactBtn');
    const monasteryGrid = qs('#monasteryGrid');
    const sketeGrid = qs('#sketeGrid');
    if (viewCardsBtn && viewCompactBtn) {
        function setCompact(compact) {
            if (monasteryGrid) monasteryGrid.classList.toggle('compact-view', compact);
            if (sketeGrid) sketeGrid.classList.toggle('compact-view', compact);
            viewCardsBtn.setAttribute('aria-pressed', compact ? 'false' : 'true');
            viewCardsBtn.classList.toggle('is-active', !compact);
            viewCompactBtn.setAttribute('aria-pressed', compact ? 'true' : 'false');
            viewCompactBtn.classList.toggle('is-active', compact);
        }
        viewCardsBtn.addEventListener('click', () => setCompact(false));
        viewCompactBtn.addEventListener('click', () => setCompact(true));
    }

    // ===== 4. Gallery Pagination, Search & Native Dialog Lightbox with 2x Zoom =====
    const galleryDataEl = qs('#galleryData');
    if (galleryDataEl) {
        const allItems = JSON.parse(galleryDataEl.textContent);
        const grid = qs('#galleryGrid');
        const galleryCount = qs('#galleryCount');
        const gallerySearch = qs('#gallerySearch');
        const prevBtn = qs('#prevPage');
        const nextBtn = qs('#nextPage');
        const pageCount = qs('#pageCount');
        const dialog = qs('#galleryDialog');
        const photoEl = qs('#dialogPhoto');
        const captionEl = qs('#dialogCaption');
        const numberEl = qs('#dialogNumber');
        const origEl = qs('#dialogOriginal');
        const zoomBtn = qs('#dialogZoom');
        const closeBtn = qs('#dialogClose');
        const prevPhotoBtn = qs('#dialogPrev');
        const nextPhotoBtn = qs('#dialogNext');

        const PAGE_SIZE = 24;
        let filtered = allItems;
        let page = 0;
        let currentIndex = 0;
        let opener = null;
        let zoomed = false;

        function setZoom(state) {
            zoomed = state;
            if (photoEl) photoEl.classList.toggle('zoomed', zoomed);
            if (zoomBtn) {
                zoomBtn.textContent = zoomed ? '1×' : '2×';
                zoomBtn.setAttribute('aria-pressed', zoomed ? 'true' : 'false');
            }
        }

        function showPhoto() {
            const item = filtered[currentIndex];
            if (!item || !photoEl) return;
            setZoom(false);
            photoEl.src = item.src;
            photoEl.alt = item.name;
            if (captionEl) captionEl.textContent = item.name;
            if (numberEl) numberEl.textContent = `${currentIndex + 1} / ${filtered.length}`;
            if (origEl) origEl.href = item.src;
        }

        function movePhoto(step) {
            if (!filtered.length) return;
            currentIndex = (currentIndex + step + filtered.length) % filtered.length;
            showPhoto();
        }

        function renderPage() {
            const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
            page = Math.min(Math.max(0, page), totalPages - 1);
            const start = page * PAGE_SIZE;
            const end = Math.min(start + PAGE_SIZE, filtered.length);

            const frag = document.createDocumentFragment();
            for (let i = start; i < end; i++) {
                const item = filtered[i];
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'photo-card';

                const thumb = document.createElement('div');
                thumb.className = 'photo-thumb';

                const img = document.createElement('img');
                img.src = item.src;
                img.alt = item.name;
                img.loading = (i - start < 8) ? 'eager' : 'lazy';
                img.decoding = 'async';
                img.addEventListener('error', () => {
                    if (img.dataset.errHandled) return;
                    img.dataset.errHandled = '1';
                    img.alt = `${item.name} (μη διαθέσιμη εικόνα)`;
                });

                const cap = document.createElement('span');
                cap.className = 'photo-caption';
                cap.textContent = item.name;

                thumb.appendChild(img);
                btn.append(thumb, cap);
                btn.addEventListener('click', () => {
                    opener = btn;
                    currentIndex = i;
                    showPhoto();
                    if (dialog && typeof dialog.showModal === 'function') {
                        dialog.showModal();
                    }
                });
                frag.appendChild(btn);
            }

            grid.replaceChildren(frag);
            if (galleryCount) {
                galleryCount.textContent = filtered.length
                    ? `Εικόνες ${start + 1}–${end} από ${filtered.length}`
                    : 'Δεν βρέθηκαν εικόνες.';
            }
            if (pageCount) pageCount.textContent = `Σελίδα ${page + 1} / ${totalPages}`;
            if (prevBtn) prevBtn.disabled = page === 0;
            if (nextBtn) nextBtn.disabled = page >= totalPages - 1;
        }

        if (gallerySearch) {
            gallerySearch.addEventListener('input', () => {
                const q = normalizeGreek(gallerySearch.value.trim());
                filtered = allItems.filter((it) => normalizeGreek(it.name).includes(q));
                page = 0;
                renderPage();
            });
        }

        if (prevBtn) {
            prevBtn.addEventListener('click', () => {
                page--;
                renderPage();
                if (prevBtn.disabled && nextBtn) nextBtn.focus();
            });
        }
        if (nextBtn) {
            nextBtn.addEventListener('click', () => {
                page++;
                renderPage();
                if (nextBtn.disabled && prevBtn) prevBtn.focus();
            });
        }

        if (dialog) {
            if (closeBtn) closeBtn.addEventListener('click', () => dialog.close());
            if (zoomBtn) zoomBtn.addEventListener('click', () => setZoom(!zoomed));
            if (photoEl) {
                photoEl.addEventListener('click', () => { if (zoomed) setZoom(false); });
            }
            if (prevPhotoBtn) prevPhotoBtn.addEventListener('click', () => movePhoto(-1));
            if (nextPhotoBtn) nextPhotoBtn.addEventListener('click', () => movePhoto(1));
            dialog.addEventListener('click', (e) => {
                if (e.target === dialog) dialog.close();
            });
            dialog.addEventListener('close', () => {
                setZoom(false);
                if (photoEl) photoEl.removeAttribute('src');
                if (opener && typeof opener.focus === 'function') opener.focus();
            });
            dialog.addEventListener('keydown', (e) => {
                if (e.key === 'ArrowLeft') { e.preventDefault(); movePhoto(-1); }
                if (e.key === 'ArrowRight') { e.preventDefault(); movePhoto(1); }
            });
        }

        renderPage();
    }

    // ===== 5. Video Click-Only Facades & Media Playback Coordination =====
    const bgMusic = qs('#bgMusic');

    function resetFacade(slot) {
        const isFile = window.location.protocol === 'file:';
        const thumb = slot.dataset.thumb || '';
        const watchUrl = slot.dataset.watch || 'https://www.youtube.com/';
        const title = slot.dataset.title || 'Βίντεο';

        if (isFile) {
            const a = document.createElement('a');
            a.className = 'yt-facade-btn';
            a.href = watchUrl;
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
            if (thumb) a.style.backgroundImage = `url('${thumb}')`;
            const play = document.createElement('span');
            play.className = 'yt-facade-play';
            play.textContent = '▶';
            const lbl = document.createElement('span');
            lbl.className = 'yt-facade-label';
            lbl.textContent = 'Άνοιγμα στο YouTube';
            a.append(play, lbl);
            slot.replaceChildren(a);
            return;
        }

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'yt-facade-btn';
        btn.setAttribute('aria-label', `Φόρτωση και αναπαραγωγή: ${title}`);
        if (thumb) btn.style.backgroundImage = `url('${thumb}')`;
        const play = document.createElement('span');
        play.className = 'yt-facade-play';
        play.textContent = '▶';
        const lbl = document.createElement('span');
        lbl.className = 'yt-facade-label';
        lbl.textContent = 'Αναπαραγωγή βίντεο';
        btn.append(play, lbl);
        btn.addEventListener('click', () => loadFacadeIframe(slot));
        slot.replaceChildren(btn);
    }

    function stopOtherEmbeds(exceptSlot) {
        document.querySelectorAll('.video-wrapper iframe').forEach((f) => {
            if (f.parentElement && f.parentElement !== exceptSlot) {
                resetFacade(f.parentElement);
            }
        });
    }

    function pauseAllMediaExcept(activeMedia) {
        if (bgMusic && bgMusic !== activeMedia && !bgMusic.paused) bgMusic.pause();
        document.querySelectorAll('video, audio').forEach((m) => {
            if (m !== activeMedia && !m.paused) m.pause();
        });
    }

    function loadFacadeIframe(slot) {
        stopOtherEmbeds(slot);
        pauseAllMediaExcept(null);
        const iframe = document.createElement('iframe');
        iframe.src = slot.dataset.src;
        iframe.title = slot.dataset.title || 'YouTube video';
        iframe.allowFullscreen = true;
        iframe.referrerPolicy = 'strict-origin-when-cross-origin';
        iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
        slot.replaceChildren(iframe);
    }

    document.querySelectorAll('.video-slot').forEach(resetFacade);
    if (window.location.protocol === 'file:') {
        const notice = qs('#videoLocalNotice');
        if (notice) notice.hidden = false;
    }

    document.querySelectorAll('video, audio').forEach((media) => {
        media.addEventListener('play', () => {
            stopOtherEmbeds(null);
            pauseAllMediaExcept(media);
        });
    });

    // ===== 6. Chant Player (Zero initial preload) =====
    const musicToggle = qs('#musicToggle');
    const iconPlay = qs('#iconPlay');
    const iconPause = qs('#iconPause');
    const chantVolume = qs('#chantVolume');
    const chantSeek = qs('#chantSeek');
    const chantTime = qs('#chantTime');
    const chantError = qs('#chantError');

    function formatTime(sec) {
        if (!Number.isFinite(sec) || sec < 0) return '0:00';
        const m = Math.floor(sec / 60);
        const s = Math.floor(sec % 60);
        return `${m}:${s < 10 ? '0' : ''}${s}`;
    }

    function updateChantUI(isPlaying) {
        if (!musicToggle) return;
        musicToggle.setAttribute('aria-pressed', isPlaying ? 'true' : 'false');
        musicToggle.setAttribute('aria-label', isPlaying ? 'Παύση ψαλμού' : 'Αναπαραγωγή ψαλμού');
        if (iconPlay) iconPlay.style.display = isPlaying ? 'none' : 'block';
        if (iconPause) iconPause.style.display = isPlaying ? 'block' : 'none';
    }

    if (bgMusic && musicToggle) {
        if (chantVolume) {
            bgMusic.volume = parseFloat(chantVolume.value);
            chantVolume.addEventListener('input', () => {
                bgMusic.volume = parseFloat(chantVolume.value);
            });
        }
        if (chantSeek) {
            chantSeek.addEventListener('input', () => {
                if (Number.isFinite(bgMusic.duration) && bgMusic.duration > 0) {
                    bgMusic.currentTime = (parseFloat(chantSeek.value) / 100) * bgMusic.duration;
                }
            });
        }
        bgMusic.addEventListener('loadedmetadata', () => {
            if (chantTime) chantTime.textContent = `${formatTime(bgMusic.currentTime)} / ${formatTime(bgMusic.duration)}`;
        });
        bgMusic.addEventListener('timeupdate', () => {
            if (chantTime) {
                const dur = Number.isFinite(bgMusic.duration) ? formatTime(bgMusic.duration) : '0:00';
                chantTime.textContent = `${formatTime(bgMusic.currentTime)} / ${dur}`;
            }
            if (chantSeek && Number.isFinite(bgMusic.duration) && bgMusic.duration > 0) {
                chantSeek.value = String((bgMusic.currentTime / bgMusic.duration) * 100);
            }
        });
        bgMusic.addEventListener('playing', () => {
            if (chantError) chantError.hidden = true;
            updateChantUI(true);
            if ('mediaSession' in navigator && typeof MediaMetadata !== 'undefined') {
                try {
                    navigator.mediaSession.metadata = new MediaMetadata({
                        title: 'Ἐξομολογεῖσθε τῷ Κυρίῳ (Ψαλμὸς ρλε΄)',
                        artist: 'Αγιορείτικο Προσκύνημα',
                        album: 'Βυζαντινή Υμνολογία'
                    });
                    navigator.mediaSession.setActionHandler('play', () => bgMusic.play().catch(() => {}));
                    navigator.mediaSession.setActionHandler('pause', () => bgMusic.pause());
                } catch (e) {}
            }
        });
        bgMusic.addEventListener('pause', () => updateChantUI(false));
        bgMusic.addEventListener('ended', () => updateChantUI(false));
        bgMusic.addEventListener('error', () => {
            updateChantUI(false);
            if (chantError) {
                chantError.textContent = 'Αδυναμία φόρτωσης ψαλμού.';
                chantError.hidden = false;
            }
        });
        musicToggle.addEventListener('click', () => {
            if (chantError) chantError.hidden = true;
            if (bgMusic.paused) {
                stopOtherEmbeds(null);
                pauseAllMediaExcept(bgMusic);
                const p = bgMusic.play();
                if (p && typeof p.catch === 'function') {
                    p.catch(() => {
                        updateChantUI(false);
                        if (chantError) {
                            chantError.textContent = 'Αδυναμία αναπαραγωγής.';
                            chantError.hidden = false;
                        }
                    });
                }
            } else {
                bgMusic.pause();
            }
        });

        const collapseBtn = qs('#chantCollapseBtn');
        const playerBox = qs('#chantPlayer');
        if (collapseBtn && playerBox) {
            const setCollapseIcon = (col) => {
                if (window.AthosIcons) {
                    window.AthosIcons.setIconElement(collapseBtn, col ? 'chevron-left' : 'chevron-down', { size: 18, label: col ? 'Ανάπτυξη player' : 'Σύμπτυξη player' });
                } else {
                    collapseBtn.textContent = col ? '▴' : '▾';
                }
            };
            if (window.matchMedia('(max-width: 640px)').matches) {
                playerBox.classList.add('is-collapsed');
                collapseBtn.setAttribute('aria-expanded', 'false');
                setCollapseIcon(true);
            } else {
                setCollapseIcon(false);
            }
            collapseBtn.addEventListener('click', () => {
                const col = playerBox.classList.toggle('is-collapsed');
                collapseBtn.setAttribute('aria-expanded', col ? 'false' : 'true');
                setCollapseIcon(col);
            });
        }
    }

    // ===== 7. Accessible Native <dialog> Bottom Sheet Utility =====
    window.AthosUI = {
        openSheet: (opts) => {
            const dlg = document.createElement('dialog');
            dlg.className = 'athos-bottom-sheet';
            const prevFocus = document.activeElement;
            const head = document.createElement('div');
            head.className = 'athos-sheet-head';
            const h = document.createElement('h3');
            h.textContent = opts?.title || 'Επιλογές';
            const closeBtn = window.AthosIcons
                ? window.AthosIcons.makeControl({ icon: 'x', label: 'Κλείσιμο', tooltip: 'Κλείσιμο' })
                : document.createElement('button');
            if (!window.AthosIcons) {
                closeBtn.type = 'button';
                closeBtn.className = 'icon-btn';
                closeBtn.textContent = 'Κλείσιμο';
                closeBtn.setAttribute('aria-label', 'Κλείσιμο');
            }
            head.append(h, closeBtn);

            const body = document.createElement('div');
            if (typeof opts?.buildBody === 'function') opts.buildBody(body, () => closeSheet());

            dlg.append(head, body);
            document.body.append(dlg);

            function closeSheet() {
                if (dlg.open) dlg.close();
                dlg.remove();
                if (prevFocus && typeof prevFocus.focus === 'function') prevFocus.focus();
                if (typeof opts?.onClose === 'function') opts.onClose();
            }

            closeBtn.addEventListener('click', closeSheet);
            dlg.addEventListener('cancel', (e) => {
                e.preventDefault();
                closeSheet();
            });
            dlg.addEventListener('click', (e) => {
                if (e.target === dlg) closeSheet();
            });
            if (typeof dlg.showModal === 'function') dlg.showModal();
            else dlg.setAttribute('open', '');
            return { close: closeSheet, dialog: dlg };
        }
    };

    // ===== 8. Safe Global Search Shortcut (Ctrl/Cmd+K on non-editable focus) =====
    document.addEventListener('keydown', (e) => {
        if (!((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && String(e.key || '').toLowerCase() === 'k')) return;
        const t = e.target;
        const tag = t && t.tagName ? t.tagName.toLowerCase() : '';
        if (tag === 'input' || tag === 'textarea' || tag === 'select' || (t && t.isContentEditable)) return;
        const localInput = qs('#unifiedSearchInput') || qs('#filterInput') || qs('#namedayQuery');
        if (localInput) {
            e.preventDefault();
            localInput.focus();
            if (typeof localInput.select === 'function') localInput.select();
            return;
        }
        e.preventDefault();
        const rootRel = document.body?.dataset.siteRoot || './';
        window.location.href = `${rootRel}anazitisi/index.html`;
    });
})();
