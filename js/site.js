(function () {
    'use strict';

    const root = document.documentElement;
    const qs = (sel) => document.querySelector(sel);

    // ===== Global (πηγές) info toggle below choices =====
    document.addEventListener('click', (e) => {
        const srcBtn = e.target.closest('.choice-sources-btn');
        if (!srcBtn) return;
        const body = srcBtn.nextElementSibling;
        if (!body || !body.classList.contains('choice-info-body')) return;
        const willOpen = body.hidden;
        body.hidden = !willOpen;
        srcBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    });

    // ===== 1. Persistent Navigation Link Bar =====
    const navLinks = qs('#navLinks');
    if (navLinks) navLinks.hidden = false;

    // Mobile: hamburger button that opens the main links as a dropdown panel.
    const mainNav = qs('#mainNav');
    const navControls = qs('.nav-controls');
    if (mainNav && navLinks && navControls && !qs('#navMenuBtn')) {
        const menuBtn = document.createElement('button');
        menuBtn.type = 'button';
        menuBtn.id = 'navMenuBtn';
        menuBtn.className = 'control-btn nav-menu-btn';
        menuBtn.setAttribute('aria-controls', 'navLinks');
        menuBtn.setAttribute('aria-expanded', 'false');
        menuBtn.setAttribute('aria-label', 'Μενού');
        menuBtn.innerHTML = '<span class="nav-menu-bars" aria-hidden="true"><span></span><span></span><span></span></span>';
        navControls.append(menuBtn);

        const closeAllCats = (exceptBtn) => {
            navLinks.querySelectorAll('.nav-cat-toggle').forEach((btn) => {
                if (btn === exceptBtn) return;
                btn.setAttribute('aria-expanded', 'false');
                const sub = btn.nextElementSibling;
                if (sub) sub.hidden = true;
            });
        };

        const setMenuOpen = (open) => {
            mainNav.classList.toggle('nav-open', open);
            menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
            menuBtn.setAttribute('aria-label', open ? 'Κλείσιμο μενού' : 'Μενού');
            if (!open) closeAllCats(null);
        };
        menuBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            setMenuOpen(!mainNav.classList.contains('nav-open'));
        });
        navLinks.addEventListener('click', (e) => {
            const catBtn = e.target.closest('.nav-cat-toggle');
            if (catBtn) {
                e.preventDefault();
                e.stopPropagation();
                const expanded = catBtn.getAttribute('aria-expanded') === 'true';
                closeAllCats(catBtn);
                catBtn.setAttribute('aria-expanded', expanded ? 'false' : 'true');
                const sub = catBtn.nextElementSibling;
                if (sub) sub.hidden = expanded;
                return;
            }
            if (e.target.closest('a')) {
                closeAllCats(null);
                setMenuOpen(false);
            }
        });
        document.addEventListener('click', (e) => {
            if (!mainNav.contains(e.target)) {
                closeAllCats(null);
                if (mainNav.classList.contains('nav-open')) setMenuOpen(false);
            }
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                closeAllCats(null);
                if (mainNav.classList.contains('nav-open')) {
                    setMenuOpen(false);
                    menuBtn.focus();
                }
            }
        });
        window.matchMedia('(max-width: 820px)').addEventListener('change', (ev) => {
            if (!ev.matches) setMenuOpen(false);
        });
    }

    // Mobile: hide the top bar while scrolling down, reveal it on scroll up.
    const mobileNavMq = window.matchMedia('(max-width: 820px)');
    let lastNavY = window.scrollY;
    window.addEventListener('scroll', () => {
        const y = window.scrollY;
        const popoverOpen = document.querySelector('.account-popover:not([hidden]), .main-nav.nav-open');
        if (!mobileNavMq.matches || y < 80 || popoverOpen) {
            root.classList.remove('nav-scrolled-away');
            lastNavY = y;
            return;
        }
        if (Math.abs(y - lastNavY) < 8) return;
        root.classList.toggle('nav-scrolled-away', y > lastNavY);
        lastNavY = y;
    }, { passive: true });

    // ===== 2. Page-Scoped UI Initializers (Filter, View Toggle, Gallery, Video Facades) =====
    function normalizeGreek(str) {
        return (str || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .replace(/ς/g, 'σ');
    }

    const bgMusic = qs('#bgMusic');
    let authPromptTimer = null;

    function resetFacade(slot) {
        const isFile = window.location.protocol === 'file:';
        const thumb = slot.dataset.thumb || '';
        const thumbFallback = slot.dataset.thumbFallback || '';
        const watchUrl = slot.dataset.watch || 'https://www.youtube.com/';
        const title = slot.dataset.title || 'Βίντεο';

        const makeThumbImg = () => {
            if (!thumb) return null;
            const img = document.createElement('img');
            img.className = 'yt-facade-thumb';
            img.src = thumb;
            img.alt = title;
            img.loading = 'eager';
            img.decoding = 'async';
            img.referrerPolicy = 'no-referrer';
            img.addEventListener('error', () => {
                if (!img.dataset.fb1 && thumbFallback && img.src !== thumbFallback) {
                    img.dataset.fb1 = '1';
                    img.src = thumbFallback;
                    return;
                }
                if (img.dataset.fb2) return;
                img.dataset.fb2 = '1';
                const rootRel = document.body?.dataset?.siteRoot || './';
                img.src = `${rootRel}photos/hero_icon_cross.jpg`;
            });
            return img;
        };

        if (isFile) {
            const a = document.createElement('a');
            a.className = 'yt-facade-btn';
            a.href = watchUrl;
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
            const tImg = makeThumbImg();
            if (tImg) a.append(tImg);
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
        const tImg = makeThumbImg();
        if (tImg) btn.append(tImg);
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

    let siteFeatureAbort = null;

    function unmountSitePageFeatures() {
        if (siteFeatureAbort) {
            siteFeatureAbort.abort();
            siteFeatureAbort = null;
        }
        document.querySelectorAll('dialog.athos-bottom-sheet').forEach((d) => {
            try { if (d.open) d.close(); } catch (e) {}
            d.remove();
        });
        document.querySelectorAll('dialog[open]').forEach((d) => {
            try { d.close(); } catch (e) {}
        });
        if (authPromptTimer) {
            clearTimeout(authPromptTimer);
            authPromptTimer = null;
        }
        const authPrompt = document.getElementById('athosAuthPrompt');
        if (authPrompt) authPrompt.remove();
        document.querySelectorAll('[data-site-mounted]').forEach((el) => {
            delete el.dataset.siteMounted;
        });
        document.querySelectorAll('[data-site-media-bound]').forEach((el) => {
            delete el.dataset.siteMediaBound;
        });
    }

    function mountSitePageFeatures() {
        if (siteFeatureAbort) siteFeatureAbort.abort();
        siteFeatureAbort = new AbortController();
        const sig = siteFeatureAbort.signal;

        const filterInput = qs('#filterInput');
        const filterCount = qs('#filterCount');
        if (filterInput && !filterInput.dataset.siteMounted) {
            filterInput.dataset.siteMounted = '1';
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
            filterInput.addEventListener('input', runFilter, { signal: sig });
            runFilter();
        }

        const viewCardsBtn = qs('#viewCardsBtn');
        const viewCompactBtn = qs('#viewCompactBtn');
        const monasteryGrid = qs('#monasteryGrid');
        const sketeGrid = qs('#sketeGrid');
        if (viewCardsBtn && viewCompactBtn && !viewCardsBtn.dataset.siteMounted) {
            viewCardsBtn.dataset.siteMounted = '1';
            function setCompact(compact) {
                if (monasteryGrid) monasteryGrid.classList.toggle('compact-view', compact);
                if (sketeGrid) sketeGrid.classList.toggle('compact-view', compact);
                viewCardsBtn.setAttribute('aria-pressed', compact ? 'false' : 'true');
                viewCardsBtn.classList.toggle('is-active', !compact);
                viewCompactBtn.setAttribute('aria-pressed', compact ? 'true' : 'false');
                viewCompactBtn.classList.toggle('is-active', compact);
            }
            viewCardsBtn.addEventListener('click', () => setCompact(false), { signal: sig });
            viewCompactBtn.addEventListener('click', () => setCompact(true), { signal: sig });
        }

        const galleryDataEl = qs('#galleryData');
        const galleryCatBtns = Array.from(document.querySelectorAll('[data-home-gallery-cat]'));
        if ((galleryDataEl || (galleryCatBtns.length && window.MEDIA_CATEGORIES)) && !qs('#galleryGrid')?.dataset.siteMounted) {
            const galleryHost = galleryDataEl || qs('#galleryGrid');
            if (galleryHost) galleryHost.dataset.siteMounted = '1';
            const getCatItems = (cat) => {
                if (cat && window.MEDIA_CATEGORIES && Array.isArray(window.MEDIA_CATEGORIES[cat])) {
                    const rootRel = document.body?.dataset.siteRoot || './';
                    return window.MEDIA_CATEGORIES[cat].map((it) => ({
                        ...it,
                        src: it.src.startsWith('http') || it.src.startsWith(rootRel) ? it.src : `${rootRel}${it.src}`
                    }));
                }
                return galleryDataEl ? JSON.parse(galleryDataEl.textContent) : [];
            };
            let activeGalleryCat = galleryCatBtns[0]?.dataset.homeGalleryCat || '';
            let allItems = getCatItems(activeGalleryCat);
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

            const PAGE_SIZE = galleryCatBtns.length ? 12 : 24;
            let filtered = allItems;
            let page = 0;
            let currentIndex = 0;
            let opener = null;
            let zoomed = false;

            function setZoom(state) {
                zoomed = state;
                if (photoEl) photoEl.classList.toggle('zoomed', zoomed);
                const stage = dialog?.querySelector('.dialog-stage');
                if (stage) {
                    stage.classList.toggle('is-zoomed', zoomed);
                    if (zoomed) { stage.scrollTop = 0; stage.scrollLeft = 0; }
                }
                if (zoomBtn) {
                    zoomBtn.textContent = zoomed ? '1×' : '2×';
                    zoomBtn.setAttribute('aria-pressed', zoomed ? 'true' : 'false');
                }
            }

            function showPhoto() {
                const item = filtered[currentIndex];
                if (!item || !photoEl) return;
                setZoom(false);
                if (numberEl) numberEl.textContent = `${currentIndex + 1} / ${filtered.length}`;
                if (origEl) origEl.href = item.src;
                if (captionEl) captionEl.textContent = `${item.name} — Παρακαλώ περιμένετε…`;
                photoEl.hidden = false;
                photoEl.style.opacity = '0.35';
                photoEl.alt = item.name;
                photoEl.onload = () => {
                    photoEl.style.opacity = '1';
                    if (captionEl) captionEl.textContent = item.name;
                };
                photoEl.onerror = () => {
                    photoEl.style.opacity = '1';
                    if (captionEl) captionEl.textContent = `${item.name} (αδυναμία φόρτωσης εικόνας)`;
                };
                photoEl.src = item.src;
                if (photoEl.complete && photoEl.naturalWidth > 0) {
                    photoEl.style.opacity = '1';
                    if (captionEl) captionEl.textContent = item.name;
                }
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
                    thumb.className = 'photo-thumb is-loading';
                    const img = document.createElement('img');
                    img.src = item.src;
                    img.alt = item.name;
                    img.loading = (i - start < 8) ? 'eager' : 'lazy';
                    img.decoding = 'async';
                    img.addEventListener('load', () => {
                        thumb.classList.remove('is-loading');
                    });
                    img.addEventListener('error', () => {
                        thumb.classList.remove('is-loading');
                        if (img.dataset.errHandled) return;
                        img.dataset.errHandled = '1';
                        img.alt = `${item.name} (μη διαθέσιμη εικόνα)`;
                    });
                    if (img.complete) thumb.classList.remove('is-loading');
                    const cap = document.createElement('span');
                    cap.className = 'photo-caption';
                    cap.textContent = item.name;
                    thumb.appendChild(img);
                    btn.append(thumb, cap);
                    btn.addEventListener('click', () => {
                        opener = btn;
                        currentIndex = i;
                        showPhoto();
                        if (dialog && typeof dialog.showModal === 'function') dialog.showModal();
                    });
                    frag.appendChild(btn);
                }

                if (!grid) return;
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

            galleryCatBtns.forEach((btn) => {
                btn.addEventListener('click', () => {
                    activeGalleryCat = btn.dataset.homeGalleryCat || '';
                    galleryCatBtns.forEach((b) => {
                        const isOn = b === btn;
                        b.setAttribute('aria-pressed', isOn ? 'true' : 'false');
                        b.classList.toggle('is-active', isOn);
                    });
                    allItems = getCatItems(activeGalleryCat);
                    const q = normalizeGreek(gallerySearch?.value.trim() || '');
                    filtered = q ? allItems.filter((it) => normalizeGreek(it.name).includes(q)) : allItems;
                    page = 0;
                    renderPage();
                }, { signal: sig });
            });
            gallerySearch?.addEventListener('input', () => {
                const q = normalizeGreek(gallerySearch.value.trim());
                filtered = allItems.filter((it) => normalizeGreek(it.name).includes(q));
                page = 0;
                renderPage();
            }, { signal: sig });
            prevBtn?.addEventListener('click', () => { page--; renderPage(); if (prevBtn.disabled && nextBtn) nextBtn.focus(); }, { signal: sig });
            nextBtn?.addEventListener('click', () => { page++; renderPage(); if (nextBtn.disabled && prevBtn) prevBtn.focus(); }, { signal: sig });
            if (dialog) {
                closeBtn?.addEventListener('click', () => dialog.close(), { signal: sig });
                zoomBtn?.addEventListener('click', () => setZoom(!zoomed), { signal: sig });
                photoEl?.addEventListener('click', () => { if (zoomed) setZoom(false); }, { signal: sig });
                prevPhotoBtn?.addEventListener('click', () => movePhoto(-1), { signal: sig });
                nextPhotoBtn?.addEventListener('click', () => movePhoto(1), { signal: sig });
                if (origEl) {
                    origEl.addEventListener('click', (e) => {
                        e.preventDefault();
                        setZoom(false);
                        const fs = dialog.classList.toggle('is-fullscreen');
                        const lbl = origEl.querySelector('span');
                        if (lbl) lbl.textContent = fs ? 'Κανονική προβολή' : 'Πλήρης εικόνα';
                    }, { signal: sig });
                }
                let touchStartX = 0;
                let touchStartY = 0;
                dialog.addEventListener('touchstart', (e) => {
                    if (zoomed || !e.touches || e.touches.length !== 1) return;
                    touchStartX = e.touches[0].clientX;
                    touchStartY = e.touches[0].clientY;
                }, { passive: true, signal: sig });
                dialog.addEventListener('touchend', (e) => {
                    if (zoomed || !touchStartX || !e.changedTouches || !e.changedTouches.length) return;
                    const dx = e.changedTouches[0].clientX - touchStartX;
                    const dy = e.changedTouches[0].clientY - touchStartY;
                    touchStartX = 0;
                    touchStartY = 0;
                    if (Math.abs(dx) >= 42 && Math.abs(dx) > Math.abs(dy) * 1.2) {
                        movePhoto(dx < 0 ? 1 : -1);
                    }
                }, { passive: true, signal: sig });
                dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); }, { signal: sig });
                dialog.addEventListener('close', () => {
                    dialog.classList.remove('is-fullscreen');
                    const lbl = origEl?.querySelector('span');
                    if (lbl) lbl.textContent = 'Πλήρης εικόνα';
                    setZoom(false);
                    if (photoEl) photoEl.removeAttribute('src');
                    if (opener && typeof opener.focus === 'function') opener.focus();
                }, { signal: sig });
                dialog.addEventListener('keydown', (e) => {
                    if (e.key === 'ArrowLeft') { e.preventDefault(); movePhoto(-1); }
                    if (e.key === 'ArrowRight') { e.preventDefault(); movePhoto(1); }
                }, { signal: sig });
            }
            renderPage();
        }

        document.querySelectorAll('.video-slot').forEach((slot) => {
            if (!slot.dataset.siteMounted) {
                slot.dataset.siteMounted = '1';
                resetFacade(slot);
            }
        });
        if (window.location.protocol === 'file:') {
            const notice = qs('#videoLocalNotice');
            if (notice) notice.hidden = false;
        }
        document.querySelectorAll('video, audio').forEach((media) => {
            if (media.id === 'bgMusic' || media.dataset.siteMediaBound) return;
            media.dataset.siteMediaBound = '1';
            media.addEventListener('play', () => {
                stopOtherEmbeds(null);
                pauseAllMediaExcept(media);
            }, { signal: sig });
        });
    }

    mountSitePageFeatures();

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

            let closed = false;
            function closeSheet() {
                if (closed) return;
                closed = true;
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
            dlg.addEventListener('close', closeSheet);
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
        navigateSoft(`${rootRel}anazitisi/index.html`, true);
    });

    // ===== 8b. Mobile Full-Screen Splash & Top-Right Active Content Search =====
    function initMobileSplash() {
        const splash = qs('#mobileSplash');
        if (!splash) return;
        const isMobile = typeof window.matchMedia === 'function'
            ? window.matchMedia('(max-width: 768px)').matches
            : (window.innerWidth || 1024) <= 768;
        if (!isMobile || window.__athosSplashDone) {
            splash.hidden = true;
            return;
        }
        splash.hidden = false;
        let dismissed = false;
        let autoTimer = null;
        let hideTimer = null;

        function dismissSplash() {
            if (dismissed) return;
            dismissed = true;
            window.__athosSplashDone = true;
            if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; }
            splash.classList.add('is-fading');
            hideTimer = setTimeout(() => {
                splash.hidden = true;
                splash.classList.remove('is-fading');
            }, 320);
            document.removeEventListener('keydown', onKeyDismiss);
        }

        function onKeyDismiss(ev) {
            if (ev.key === 'Escape' || ev.key === 'Enter' || ev.key === ' ') {
                ev.preventDefault();
                dismissSplash();
            }
        }

        splash.addEventListener('click', dismissSplash, { once: true });
        document.addEventListener('keydown', onKeyDismiss);
        autoTimer = setTimeout(dismissSplash, 1900);
        window.addEventListener('pagehide', () => {
            if (autoTimer) clearTimeout(autoTimer);
            if (hideTimer) clearTimeout(hideTimer);
        }, { once: true });
    }
    initMobileSplash();

    document.addEventListener('submit', (e) => {
        const form = e.target && e.target.closest ? e.target.closest('.nav-search-form') : null;
        if (!form) return;
        e.preventDefault();
        const navInput = form.querySelector('.nav-search-input');
        const q = (navInput?.value || '').trim();
        const localUnified = qs('#unifiedSearchInput');
        if (localUnified && /\/anazitisi\//.test(window.location.pathname)) {
            localUnified.value = q;
            localUnified.dispatchEvent(new Event('input', { bubbles: true }));
            try {
                const u = new URL(window.location.href);
                if (q) u.searchParams.set('q', q);
                else u.searchParams.delete('q');
                window.history.replaceState({}, '', u.toString());
            } catch (err) {}
            localUnified.focus();
            return;
        }
        const rootRel = document.body?.dataset.siteRoot || './';
        const target = `${rootRel}anazitisi/index.html${q ? `?q=${encodeURIComponent(q)}` : ''}`;
        navigateSoft(target, true);
    });

    // ===== 9. Persistent Audio & Soft Navigation (PJAX) Across All Site Pages =====
    const mounts = new Map();
    const unmounts = new Map();

    function runAllUnmounts() {
        unmounts.forEach((fn) => {
            try { fn(); } catch (e) { console.error('[AthosPageNav unmount]', e); }
        });
    }
    function registerQueuedCallbacks(arr, map, fallbackPrefix) {
        if (!Array.isArray(arr)) return;
        arr.forEach((entry, idx) => {
            if (Array.isArray(entry) && entry[0] && typeof entry[1] === 'function') {
                map.set(entry[0], entry[1]);
            } else if (typeof entry === 'function') {
                map.set(`${fallbackPrefix}-${idx}`, entry);
            }
        });
        arr.length = 0;
    }
    registerQueuedCallbacks(window.__ATHOS_MOUNTS, mounts, 'queued-mount');
    registerQueuedCallbacks(window.__ATHOS_UNMOUNTS, unmounts, 'queued-unmount');
    mounts.set('site-features', mountSitePageFeatures);
    unmounts.set('site-features', unmountSitePageFeatures);

    const loadedScriptPaths = new Set();
    const inFlightScripts = new Map();
    document.querySelectorAll('script[src]').forEach((sc) => {
        try {
            const u = new URL(sc.src, window.location.href);
            loadedScriptPaths.add(u.pathname + u.search);
        } catch (e) {}
    });

    function runAllMounts() {
        mounts.forEach((fn) => {
            try { fn(); } catch (e) { console.error('[AthosPageNav mount]', e); }
        });
    }

    function loadScriptSequentially(absUrl, attempt = 0) {
        let path = '';
        try {
            const u = new URL(absUrl, window.location.href);
            path = u.pathname + u.search;
        } catch (e) {
            return Promise.resolve(false);
        }
        if (loadedScriptPaths.has(path)) return Promise.resolve(true);
        if (inFlightScripts.has(path)) return inFlightScripts.get(path);

        const p = new Promise((resolve) => {
            let s = null;
            const fail = () => {
                inFlightScripts.delete(path);
                if (s && s.parentNode) s.remove();
                if (attempt < 1) {
                    setTimeout(() => {
                        loadScriptSequentially(absUrl, attempt + 1).then(resolve);
                    }, 200);
                } else {
                    resolve(false);
                }
            };
            try {
                s = document.createElement('script');
                s.src = absUrl;
                s.async = false;
                s.onload = () => {
                    inFlightScripts.delete(path);
                    loadedScriptPaths.add(path);
                    resolve(true);
                };
                s.onerror = fail;
                document.body.appendChild(s);
            } catch (e) {
                fail();
            }
        });

        inFlightScripts.set(path, p);
        return p;
    }

    // Restore collapse / volume smoothly on cold reload (audio continues uninterrupted on soft nav)
    try {
        const savedS = JSON.parse(sessionStorage.getItem('athos-chant-ui-v1') || 'null');
        if (savedS && bgMusic && Number.isFinite(savedS.volume)) {
            bgMusic.volume = Math.min(1, Math.max(0, savedS.volume));
            if (chantVolume) chantVolume.value = String(bgMusic.volume);
        }
        if (bgMusic) {
            bgMusic.addEventListener('volumechange', () => {
                try { sessionStorage.setItem('athos-chant-ui-v1', JSON.stringify({ volume: bgMusic.volume })); } catch (e) {}
            });
        }
    } catch (e) {}

    let navInFlight = null;
    let activeNavToken = 0;

    function focusElementSafely(el) {
        if (!el || typeof el.focus !== 'function') return;
        if (!el.hasAttribute('tabindex') && el.tabIndex < 0) {
            el.setAttribute('tabindex', '-1');
            el.addEventListener('blur', () => {
                if (el.getAttribute('tabindex') === '-1') el.removeAttribute('tabindex');
            }, { once: true });
        }
        try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); }
    }

    async function navigateSoft(targetHref, pushHistory) {
        const myToken = ++activeNavToken;
        if (window.location.protocol === 'file:' || !('DOMParser' in window)) {
            window.location.href = targetHref;
            return;
        }
        const resolved = new URL(targetHref, window.location.href);
        if (resolved.origin !== window.location.origin) {
            window.location.href = targetHref;
            return;
        }
        if (navInFlight) navInFlight.abort();
        navInFlight = new AbortController();

        let navToast = document.getElementById('athosNavLoading');
        if (!navToast) {
            navToast = document.createElement('div');
            navToast.id = 'athosNavLoading';
            navToast.className = 'athos-nav-loading';
            navToast.setAttribute('role', 'status');
            navToast.setAttribute('aria-live', 'polite');
            navToast.textContent = 'Παρακαλώ περιμένετε…';
            document.body.appendChild(navToast);
        }
        navToast.hidden = false;

        try {
            const res = await fetch(resolved.href, { signal: navInFlight.signal, headers: { 'X-Athos-Nav': '1' } });
            if (myToken !== activeNavToken) return;
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const html = await res.text();
            if (myToken !== activeNavToken) return;
            const nextDoc = new DOMParser().parseFromString(html, 'text/html');
            const nextMain = nextDoc.querySelector('#main');
            const curMain = qs('#main');
            if (!nextMain || !curMain) {
                window.location.href = resolved.href;
                return;
            }

            // Close temporary dialogs/menus/kiosk before swap (never touch #bgMusic / #chantPlayer!)
            window.dispatchEvent(new CustomEvent('athos:before-nav', { detail: { from: window.location.pathname } }));
            runAllUnmounts();
            document.querySelectorAll('dialog[open]').forEach((d) => { try { d.close(); } catch (e) {} });
            document.body.classList.remove('athos-kiosk-mode', 'athos-daily-printing', 'athos-daily-print-public');
            const accMenu = qs('#navAccountMenu');
            const accBtn = qs('#navAccountMenuBtn');
            if (accMenu && !accMenu.hidden) {
                accMenu.hidden = true;
                if (accBtn) accBtn.setAttribute('aria-expanded', 'false');
            }

            // Sync document metadata, canonical/hreflang, OG/Twitter, JSON-LD & icon hrefs before pushState
            document.title = nextDoc.title || document.title;
            document.documentElement.lang = nextDoc.documentElement.lang || 'el';
            document.body.className = nextDoc.body?.className || '';
            document.body.dataset.siteRoot = nextDoc.body?.dataset?.siteRoot || './';

            const syncHeadSelector = (selector) => {
                document.head.querySelectorAll(selector).forEach((n) => n.remove());
                nextDoc.head.querySelectorAll(selector).forEach((n) => document.head.appendChild(document.importNode(n, true)));
            };
            syncHeadSelector('link[rel="canonical"], link[rel="alternate"][hreflang]');
            syncHeadSelector('meta[name="description"], meta[property^="og:"], meta[name^="twitter:"]');
            syncHeadSelector('script[type="application/ld+json"]');

            document.head.querySelectorAll('link[rel*="icon"], link[rel="manifest"]').forEach((curLink) => {
                const rawHref = curLink.getAttribute('href');
                if (!rawHref) return;
                try {
                    const relMatch = curLink.getAttribute('rel');
                    const sizesMatch = curLink.getAttribute('sizes');
                    const candidates = Array.from(nextDoc.head.querySelectorAll('link[rel*="icon"], link[rel="manifest"]'));
                    const matched = candidates.find((c) => c.getAttribute('rel') === relMatch && c.getAttribute('sizes') === sizesMatch)
                        || candidates.find((c) => c.getAttribute('rel') === relMatch);
                    if (matched && matched.getAttribute('href')) {
                        curLink.setAttribute('href', new URL(matched.getAttribute('href'), resolved.href).href);
                    } else {
                        curLink.setAttribute('href', new URL(rawHref, window.location.href).href);
                    }
                } catch (e) {}
            });

            const curBg = qs('.home-fixed-bg');
            const nextBg = nextDoc.querySelector('.home-fixed-bg');
            if (curBg && !nextBg) curBg.remove();
            else if (!curBg && nextBg) document.body.prepend(document.importNode(nextBg, true));

            // Save outgoing scroll position on forward nav & update URL/History before scripts inspect window.location
            const popScrollY = !pushHistory && typeof history.state?.athosScrollY === 'number'
                ? history.state.athosScrollY
                : null;
            if (pushHistory) {
                try {
                    history.replaceState({ ...(history.state || {}), athosNav: true, athosScrollY: window.scrollY }, '');
                } catch (e) {}
                history.pushState({ athosNav: true, athosScrollY: 0 }, '', resolved.href);
            }

            // Swap main workspace & chrome links while preserving #navToggle listener & #chantPlayer audio element!
            curMain.replaceWith(document.importNode(nextMain, true));

            const curLogo = qs('.nav-logo');
            const nextLogo = nextDoc.querySelector('.nav-logo');
            if (curLogo && nextLogo) {
                curLogo.href = nextLogo.getAttribute('href') || curLogo.href;
                const curImg = curLogo.querySelector('img');
                const nextImg = nextLogo.querySelector('img');
                if (curImg && nextImg && nextImg.getAttribute('src')) curImg.src = nextImg.getAttribute('src');
            }

            const curNavLinks = qs('#navLinks');
            const nextNavLinks = nextDoc.querySelector('#navLinks');
            if (curNavLinks && nextNavLinks) {
                curNavLinks.replaceChildren(...Array.from(nextNavLinks.childNodes).map((n) => document.importNode(n, true)));
            }

            const curSearchForm = qs('.nav-search-form');
            const nextSearchForm = nextDoc.querySelector('.nav-search-form');
            if (curSearchForm && nextSearchForm) {
                curSearchForm.setAttribute('action', nextSearchForm.getAttribute('action') || curSearchForm.getAttribute('action') || '');
            }

            const curFooter = qs('footer.main-footer');
            const nextFooter = nextDoc.querySelector('footer.main-footer');
            if (curFooter && nextFooter) {
                curFooter.replaceWith(document.importNode(nextFooter, true));
            }

            const curBot = qs('#mobileBottomNav');
            const nextBot = nextDoc.querySelector('#mobileBottomNav');
            if (curBot && nextBot) {
                curBot.replaceWith(document.importNode(nextBot, true));
            } else if (curBot && !nextBot) {
                curBot.remove();
            } else if (!curBot && nextBot) {
                qs('footer.main-footer')?.insertAdjacentElement('afterend', document.importNode(nextBot, true));
            }

            // Sync inline page data scripts (e.g. #galleryData on /odoiporiko/*, #archiveSpotlightData on /)
            document.querySelectorAll('script[type="application/json"][id]').forEach((el) => el.remove());
            nextDoc.querySelectorAll('script[type="application/json"][id]').forEach((el) => {
                document.body.appendChild(document.importNode(el, true));
            });

            if (bgMusic) updateChantUI(!bgMusic.paused);

            // Load any scripts needed by the target page that aren't loaded yet
            const newScripts = Array.from(nextDoc.querySelectorAll('script[src]'))
                .map((s) => new URL(s.getAttribute('src'), resolved.href).href);
            for (const srcUrl of newScripts) {
                const ok = await loadScriptSequentially(srcUrl);
                if (myToken !== activeNavToken) return;
                if (!ok) {
                    console.warn('[AthosPageNav] Script failed:', srcUrl);
                    if (navigator.onLine !== false) {
                        window.location.href = resolved.href;
                        return;
                    }
                }
            }

            runAllMounts();

            let targetEl = null;
            if (resolved.hash) {
                try {
                    targetEl = document.getElementById(decodeURIComponent(resolved.hash.slice(1)));
                } catch (e) {}
            }
            if (targetEl) {
                targetEl.scrollIntoView({ behavior: 'auto' });
                focusElementSafely(targetEl);
            } else if (popScrollY !== null) {
                window.scrollTo({ top: popScrollY, behavior: 'instant' });
                focusElementSafely(qs('#main'));
                requestAnimationFrame(() => window.scrollTo({ top: popScrollY, behavior: 'instant' }));
            } else {
                window.scrollTo(0, 0);
                focusElementSafely(qs('#main'));
            }
        } catch (err) {
            if (err && err.name === 'AbortError') return;
            if (myToken !== activeNavToken) return;
            window.location.href = resolved.href;
        } finally {
            const t = document.getElementById('athosNavLoading');
            if (t && myToken === activeNavToken) t.hidden = true;
        }
    }

    function isSoftNavCandidate(anchor) {
        if (!anchor || !anchor.href) return false;
        if (anchor.hasAttribute('download') || anchor.dataset.noPjax !== undefined) return false;
        const tgt = anchor.getAttribute('target');
        if (tgt && tgt !== '_self') return false;
        const rawHref = anchor.getAttribute('href') || '';
        if (rawHref.startsWith('#') || rawHref.startsWith('mailto:') || rawHref.startsWith('tel:') || rawHref.startsWith('javascript:')) return false;
        let url;
        try { url = new URL(anchor.href, window.location.href); } catch (e) { return false; }
        if (url.origin !== window.location.origin) return false;
        if (url.pathname === window.location.pathname && url.search === window.location.search && url.hash) return false;
        if (/\.(xml|json|ics|mp3|pdf|jpg|jpeg|png|webp|svg|webmanifest)$/i.test(url.pathname)) return false;
        return true;
    }

    document.addEventListener('click', (e) => {
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        const anchor = e.target.closest ? e.target.closest('a') : null;
        if (!isSoftNavCandidate(anchor)) return;
        e.preventDefault();
        navigateSoft(anchor.href, true);
    });

    window.addEventListener('popstate', () => {
        navigateSoft(window.location.href, false);
    });

    window.AthosPageNav = {
        onMount: (id, fn) => { if (id && typeof fn === 'function') mounts.set(id, fn); },
        onUnmount: (id, fn) => { if (id && typeof fn === 'function') unmounts.set(id, fn); },
        mountAll: runAllMounts,
        navigateTo: (url) => navigateSoft(url, true)
    };

    // Global lightweight Service Worker bootstrap so SW installs even from pages without athos_hub.js
    if ('serviceWorker' in navigator && window.location.protocol !== 'file:') {
        const regGlobalSw = () => {
            const rootRel = document.body?.dataset?.siteRoot || './';
            navigator.serviceWorker.register(`${rootRel}sw.js`, { scope: rootRel }).catch(() => {});
        };
        if (document.readyState === 'complete') regGlobalSw();
        else window.addEventListener('load', regGlobalSw, { once: true });
    }

    // ===== Global Auth-Required Prompt (triggered by AthosAccount.requireAuth) =====
    window.addEventListener('athos:auth-required', (e) => {
        // Avoid duplicate prompts
        if (authPromptTimer) return;
        const existing = document.getElementById('athosAuthPrompt');
        if (existing) { existing.remove(); }

        const bar = document.createElement('div');
        bar.id = 'athosAuthPrompt';
        bar.setAttribute('role', 'alert');
        Object.assign(bar.style, {
            position: 'fixed', bottom: '1rem', left: '50%', transform: 'translateX(-50%)',
            zIndex: '9999', background: '#1a1612', color: '#e8dcc8', border: '1px solid #b99a58',
            borderRadius: '0.75rem', padding: '0.75rem 1.25rem', display: 'flex',
            alignItems: 'center', gap: '0.75rem', boxShadow: '0 4px 20px rgba(0,0,0,0.5)',
            fontFamily: 'inherit', fontSize: '0.95rem', maxWidth: '90vw'
        });

        const msg = document.createElement('span');
        msg.textContent = 'Συνδεθείτε (Google ή Email) για προσωπικές λειτουργίες.';
        bar.append(msg);

        const signBtn = document.createElement('button');
        signBtn.type = 'button';
        signBtn.textContent = 'Σύνδεση / Εγγραφή';
        Object.assign(signBtn.style, {
            background: '#b99a58', color: '#1a1612', border: 'none', borderRadius: '0.5rem',
            padding: '0.4rem 0.9rem', cursor: 'pointer', fontWeight: '600', fontSize: '0.9rem',
            whiteSpace: 'nowrap'
        });
        signBtn.addEventListener('click', async () => {
            if (typeof window.AthosAccount?.openAuthModal === 'function') {
                bar.remove();
                window.AthosAccount.openAuthModal('login');
                return;
            }
            signBtn.textContent = '…';
            try {
                await window.AthosAccount.signInWithGoogle();
                bar.remove();
            } catch (err) {
                msg.textContent = err?.code === 'auth/popup-closed-by-user'
                    ? 'Σύνδεση ακυρώθηκε.'
                    : `Σφάλμα: ${err?.code || err?.message || 'Δοκιμάστε ξανά.'}`;
                signBtn.textContent = 'Σύνδεση';
            }
        });
        bar.append(signBtn);

        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.textContent = '✕';
        closeBtn.setAttribute('aria-label', 'Κλείσιμο');
        Object.assign(closeBtn.style, {
            background: 'none', color: '#b99a58', border: 'none', cursor: 'pointer',
            fontSize: '1.1rem', padding: '0 0.2rem'
        });
        closeBtn.addEventListener('click', () => bar.remove());
        bar.append(closeBtn);

        document.body.append(bar);
        authPromptTimer = setTimeout(() => { bar.remove(); authPromptTimer = null; }, 8000);
    });

    (function initScrollTopButton() {
        const btn = document.getElementById('scrollTopBtn') || (() => {
            const b = document.createElement('button');
            b.type = 'button';
            b.id = 'scrollTopBtn';
            b.className = 'scroll-top-btn';
            b.setAttribute('aria-label', 'Επιστροφή στην κορυφή');
            b.title = 'Επιστροφή στην κορυφή';
            b.hidden = true;
            const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            svg.setAttribute('viewBox', '0 0 24 24');
            svg.setAttribute('width', '20');
            svg.setAttribute('height', '20');
            svg.setAttribute('fill', 'none');
            svg.setAttribute('stroke', 'currentColor');
            svg.setAttribute('stroke-width', '2.2');
            svg.setAttribute('stroke-linecap', 'round');
            svg.setAttribute('stroke-linejoin', 'round');
            svg.setAttribute('aria-hidden', 'true');
            const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            p.setAttribute('d', 'M12 19V5M5 12l7-7 7 7');
            svg.append(p);
            b.append(svg);
            document.body.append(b);
            return b;
        })();

        function updateScrollTopBtn() {
            const isMobile = window.innerWidth <= 820;
            const show = isMobile && (window.scrollY || window.pageYOffset || 0) > 420;
            btn.hidden = !show;
            btn.classList.toggle('is-visible', show);
        }

        btn.addEventListener('click', () => {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
        window.addEventListener('scroll', updateScrollTopBtn, { passive: true });
        window.addEventListener('resize', updateScrollTopBtn, { passive: true });
        window.addEventListener('athos:navigate', () => setTimeout(updateScrollTopBtn, 60));
        updateScrollTopBtn();
    })();
})();
