(function () {
    'use strict';

    // ===== 1. Mobile & Accessible Navigation =====
    const mainNav = document.getElementById('mainNav');
    const navToggle = document.getElementById('navToggle');
    const navLinks = document.getElementById('navLinks');
    const mobileMQ = window.matchMedia('(max-width: 1050px)');

    function syncMenu() {
        if (!navLinks || !navToggle) return;
        const isMobile = mobileMQ.matches;
        if (isMobile) {
            navLinks.hidden = true;
            navToggle.setAttribute('aria-expanded', 'false');
            navToggle.setAttribute('aria-label', 'Άνοιγμα μενού');
        } else {
            navLinks.hidden = false;
            navToggle.setAttribute('aria-expanded', 'false');
        }
    }

    function closeMobileMenu(restoreFocus) {
        if (!navLinks || !navToggle || !mobileMQ.matches) return;
        if (!navLinks.hidden) {
            navLinks.hidden = true;
            navToggle.setAttribute('aria-expanded', 'false');
            navToggle.setAttribute('aria-label', 'Άνοιγμα μενού');
            if (restoreFocus) navToggle.focus();
        }
    }

    if (navToggle && navLinks) {
        syncMenu();
        if (typeof mobileMQ.addEventListener === 'function') {
            mobileMQ.addEventListener('change', syncMenu);
        } else if (typeof mobileMQ.addListener === 'function') {
            mobileMQ.addListener(syncMenu);
        }

        navToggle.addEventListener('click', () => {
            const willOpen = navLinks.hidden;
            navLinks.hidden = !willOpen;
            navToggle.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
            navToggle.setAttribute('aria-label', willOpen ? 'Κλείσιμο μενού' : 'Άνοιγμα μενού');
        });

        navLinks.addEventListener('click', (e) => {
            if (mobileMQ.matches && e.target.closest('a')) {
                closeMobileMenu(false);
            }
        });

        document.addEventListener('click', (e) => {
            if (mobileMQ.matches && mainNav && !mainNav.contains(e.target)) {
                closeMobileMenu(false);
            }
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && mobileMQ.matches && !navLinks.hidden) {
                closeMobileMenu(true);
            }
        });
    }

    // ===== 2. Theme Toggle & Text Scaling (100% / 115% / 130%) =====
    const root = document.documentElement;
    const themeToggle = document.getElementById('themeToggle');
    const themeLabel = document.getElementById('themeLabel');
    const themeColorMeta = document.querySelector('meta[name="theme-color"]');
    const textScaleBtn = document.getElementById('textScaleBtn');
    const SCALES = [
        { value: '1', label: 'Α', title: 'Κανονικό μέγεθος κειμένου (100%)' },
        { value: '1.15', label: 'Α+', title: 'Μεγαλύτερο κείμενο (115%)' },
        { value: '1.3', label: 'Α++', title: 'Μέγιστο κείμενο (130%)' }
    ];
    let scaleIndex = 0;

    function syncThemeUI() {
        const isParchment = root.getAttribute('data-theme') === 'parchment';
        if (themeLabel) {
            themeLabel.textContent = isParchment ? 'Κατανυκτικό' : 'Περγαμηνή';
        }
        if (themeToggle) {
            themeToggle.setAttribute('aria-pressed', isParchment ? 'true' : 'false');
        }
        if (themeColorMeta) {
            themeColorMeta.setAttribute('content', isParchment ? '#f5edd9' : '#17130f');
        }
    }

    if (themeToggle) {
        syncThemeUI();
        themeToggle.addEventListener('click', () => {
            const nextParchment = root.getAttribute('data-theme') !== 'parchment';
            if (nextParchment) {
                root.setAttribute('data-theme', 'parchment');
            } else {
                root.removeAttribute('data-theme');
            }
            try {
                localStorage.setItem('athos-theme', nextParchment ? 'parchment' : 'dark');
            } catch (e) {}
            syncThemeUI();
        });
    }

    function applyTextScale(idx) {
        scaleIndex = idx % SCALES.length;
        const item = SCALES[scaleIndex];
        root.style.setProperty('--text-scale', item.value);
        if (textScaleBtn) {
            textScaleBtn.textContent = item.label;
            textScaleBtn.setAttribute('aria-label', item.title);
            textScaleBtn.setAttribute('title', item.title);
        }
    }

    if (textScaleBtn) {
        try {
            const saved = localStorage.getItem('athos-text-scale');
            const found = SCALES.findIndex((s) => s.value === saved);
            if (found >= 0) scaleIndex = found;
        } catch (e) {}
        applyTextScale(scaleIndex);
        textScaleBtn.addEventListener('click', () => {
            applyTextScale(scaleIndex + 1);
            try {
                localStorage.setItem('athos-text-scale', SCALES[scaleIndex].value);
            } catch (e) {}
        });
    }

    // ===== 3. Monasteries & Sketes Search + View Toggle =====
    const monasterySearch = document.getElementById('monasterySearch');
    const monasteryGrid = document.getElementById('monasteryGrid');
    const sketeGrid = document.getElementById('sketeGrid');
    const monasterySearchStatus = document.getElementById('monasterySearchStatus');
    const viewCardsBtn = document.getElementById('viewCardsBtn');
    const viewCompactBtn = document.getElementById('viewCompactBtn');

    function normalizeGreek(str) {
        return (str || '')
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/ς/g, 'σ');
    }

    function filterMonasteriesAndSketes() {
        if (!monasterySearch) return;
        const q = normalizeGreek(monasterySearch.value.trim());
        const cards = [
            ...(monasteryGrid ? monasteryGrid.querySelectorAll('.monastery-card') : []),
            ...(sketeGrid ? sketeGrid.querySelectorAll('.monastery-card') : [])
        ];
        let visibleCount = 0;
        cards.forEach((card) => {
            const text = normalizeGreek(card.textContent);
            const match = !q || text.includes(q);
            card.hidden = !match;
            if (match) visibleCount++;
        });
        if (monasterySearchStatus) {
            monasterySearchStatus.textContent = q
                ? (visibleCount > 0 ? `Βρέθηκαν ${visibleCount} αποτελέσματα.` : 'Δεν βρέθηκαν αποτελέσματα για την αναζήτησή σας.')
                : '';
        }
    }

    if (monasterySearch) {
        monasterySearch.addEventListener('input', filterMonasteriesAndSketes);
    }

    function setMonasteryView(compact) {
        if (monasteryGrid) monasteryGrid.classList.toggle('compact-view', compact);
        if (sketeGrid) sketeGrid.classList.toggle('compact-view', compact);
        if (viewCardsBtn) viewCardsBtn.setAttribute('aria-pressed', compact ? 'false' : 'true');
        if (viewCompactBtn) viewCompactBtn.setAttribute('aria-pressed', compact ? 'true' : 'false');
    }

    if (viewCardsBtn && viewCompactBtn) {
        viewCardsBtn.addEventListener('click', () => setMonasteryView(false));
        viewCompactBtn.addEventListener('click', () => setMonasteryView(true));
    }

    // ===== 4. Media Coordination (Chant vs Videos) =====
    const bgMusic = document.getElementById('bgMusic');

    function pauseAllMediaExcept(activeEl) {
        if (bgMusic && bgMusic !== activeEl && !bgMusic.paused) {
            bgMusic.pause();
        }
        document.querySelectorAll('#videoGrid video').forEach((v) => {
            if (v !== activeEl && !v.paused) {
                v.pause();
            }
        });
    }

    // ===== 5. Accessible Modal Lightbox with Focus Trap & Zoom =====
    const lightbox = document.getElementById('lightbox');
    const lightboxImg = document.getElementById('lightboxImg');
    const lightboxCaption = document.getElementById('lightboxCaption');
    const lightboxCounter = document.getElementById('lightboxCounter');
    const lightboxClose = document.getElementById('lightboxClose');
    const lightboxZoom = document.getElementById('lightboxZoom');
    const lightboxPrev = document.getElementById('lightboxPrev');
    const lightboxNext = document.getElementById('lightboxNext');

    let activeLightboxList = [];
    let currentPhotoIndex = -1;
    let lastFocusedElement = null;
    let isZoomed = false;

    function setZoom(zoomState) {
        isZoomed = zoomState;
        if (lightboxImg) lightboxImg.classList.toggle('zoomed', isZoomed);
        if (lightboxZoom) {
            lightboxZoom.textContent = isZoomed ? '1×' : '2×';
            lightboxZoom.setAttribute('aria-pressed', isZoomed ? 'true' : 'false');
            lightboxZoom.setAttribute('aria-label', isZoomed ? 'Επαναφορά μεγέθους' : 'Μεγέθυνση εικόνας');
        }
    }

    function showLightboxPhoto(index) {
        if (!activeLightboxList.length) return;
        currentPhotoIndex = index;
        const photo = activeLightboxList[index];
        setZoom(false);
        lightboxImg.src = photo.src;
        lightboxImg.alt = photo.name;
        lightboxCaption.textContent = photo.name;
        if (lightboxCounter) {
            lightboxCounter.textContent = `${index + 1} / ${activeLightboxList.length}`;
        }
    }

    function openLightbox(list, index) {
        if (!lightbox || !list.length) return;
        lastFocusedElement = document.activeElement;
        activeLightboxList = list;
        showLightboxPhoto(index);
        lightbox.hidden = false;
        if ('inert' in lightbox) lightbox.inert = false;
        lightbox.classList.add('active');
        lightbox.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
        if (lightboxClose) lightboxClose.focus();
    }

    function closeLightbox() {
        if (!lightbox) return;
        setZoom(false);
        lightbox.classList.remove('active');
        lightbox.setAttribute('aria-hidden', 'true');
        if ('inert' in lightbox) lightbox.inert = true;
        lightbox.hidden = true;
        document.body.style.overflow = '';
        if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
            lastFocusedElement.focus();
        }
    }

    if (lightbox) {
        if ('inert' in lightbox) lightbox.inert = true;
        lightbox.hidden = true;

        lightboxClose.addEventListener('click', closeLightbox);
        if (lightboxZoom) {
            lightboxZoom.addEventListener('click', () => setZoom(!isZoomed));
        }
        if (lightboxImg) {
            lightboxImg.addEventListener('click', () => {
                if (isZoomed) setZoom(false);
            });
        }
        lightbox.addEventListener('click', (e) => {
            if (e.target === lightbox) closeLightbox();
        });

        lightboxPrev.addEventListener('click', (e) => {
            e.stopPropagation();
            if (!activeLightboxList.length) return;
            showLightboxPhoto((currentPhotoIndex - 1 + activeLightboxList.length) % activeLightboxList.length);
        });

        lightboxNext.addEventListener('click', (e) => {
            e.stopPropagation();
            if (!activeLightboxList.length) return;
            showLightboxPhoto((currentPhotoIndex + 1) % activeLightboxList.length);
        });

        document.addEventListener('keydown', (e) => {
            if (!lightbox.classList.contains('active')) return;
            if (e.key === 'Escape') {
                e.preventDefault();
                closeLightbox();
                return;
            }
            if (e.key === 'ArrowLeft') {
                e.preventDefault();
                lightboxPrev.click();
                return;
            }
            if (e.key === 'ArrowRight') {
                e.preventDefault();
                lightboxNext.click();
                return;
            }
            if (e.key === 'Tab') {
                const focusables = [lightboxZoom, lightboxClose, lightboxPrev, lightboxNext].filter(
                    (el) => el && !el.hidden && el.offsetParent !== null
                );
                if (!focusables.length) return;
                const first = focusables[0];
                const last = focusables[focusables.length - 1];
                if (e.shiftKey && document.activeElement === first) {
                    e.preventDefault();
                    last.focus();
                } else if (!e.shiftKey && document.activeElement === last) {
                    e.preventDefault();
                    first.focus();
                }
            }
        });
    }

    // ===== 6. Visual Archive Subcategories, Pagination & Video Facades =====
    const mediaCategories = window.MEDIA_CATEGORIES || {};
    const PAGE_SIZE = 24;
    const renderedCounts = {};
    const initializedTabs = {};

    const YOUTUBE_VIDEOS = [
        {
            src: 'https://www.youtube.com/embed/gNTsjJX26zE?autoplay=1',
            watchUrl: 'https://www.youtube.com/watch?v=gNTsjJX26zE',
            thumb: 'https://i.ytimg.com/vi/gNTsjJX26zE/hqdefault.jpg',
            caption: 'Απολυτίκιον Αγίου Αθανασίου του εν Άθω'
        },
        {
            src: 'https://www.youtube.com/embed/videoseries?list=PL8Q_VyyqmnTk4WHmzWcRY1SllPQ3aVFIn&autoplay=1',
            watchUrl: 'https://www.youtube.com/playlist?list=PL8Q_VyyqmnTk4WHmzWcRY1SllPQ3aVFIn',
            thumb: '',
            caption: 'Παναγία η Μητέρα του Φωτός (Πλήρης Σειρά)'
        },
        {
            src: 'https://www.youtube.com/embed/8Quzcqf6ZXA?autoplay=1',
            watchUrl: 'https://www.youtube.com/watch?v=8Quzcqf6ZXA',
            thumb: 'https://i.ytimg.com/vi/8Quzcqf6ZXA/hqdefault.jpg',
            caption: 'Πνευματική Στιγμή'
        },
        {
            src: 'https://www.youtube.com/embed/-23bOKvQoyQ?autoplay=1',
            watchUrl: 'https://www.youtube.com/watch?v=-23bOKvQoyQ',
            thumb: 'https://i.ytimg.com/vi/-23bOKvQoyQ/hqdefault.jpg',
            caption: 'Λόγος Παρηγοριάς'
        },
        {
            src: 'https://www.youtube.com/embed/yblIjaWSrGs?autoplay=1',
            watchUrl: 'https://www.youtube.com/watch?v=yblIjaWSrGs',
            thumb: 'https://i.ytimg.com/vi/yblIjaWSrGs/hqdefault.jpg',
            caption: 'Πνευματική Ομιλία'
        }
    ];

    const EXISTING_LOCAL_VIDEOS = [
        {
            src: 'videos/0-02-05-375992f4dc66f9742d6bbb23220ef4da669464dd27d0cb33534bd1d5ae1b5d3c_f1b6997920e3438f.mp4',
            name: 'Στιγμές από το Άγιον Όρος #1'
        },
        {
            src: 'videos/0-02-05-4f1cbac594ec223c654869f67035ded7978c68db9cfbac22e0205930f01e0c0d_6a81c1334329b2b1.mp4',
            name: 'Στιγμές από το Άγιον Όρος #2'
        },
        {
            src: 'videos/0-02-05-8383896b0f5c49b578d2d82e2cc638679754e0334def8952303c5752f9c4b486_fff670569b1479bb.mp4',
            name: 'Στιγμές από το Άγιον Όρος #3'
        }
    ];

    function createPhotoCard(list, index) {
        const photo = list[index];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'gallery-item';

        const thumbDiv = document.createElement('div');
        thumbDiv.className = 'gallery-thumb';

        const img = document.createElement('img');
        img.src = photo.src;
        img.alt = photo.name;
        img.loading = 'lazy';
        img.decoding = 'async';
        img.addEventListener('error', () => {
            if (img.dataset.errHandled) return;
            img.dataset.errHandled = '1';
            img.alt = `${photo.name} (μη διαθέσιμη εικόνα)`;
        });

        const caption = document.createElement('span');
        caption.className = 'gallery-caption';
        caption.textContent = photo.name;

        thumbDiv.appendChild(img);
        btn.appendChild(thumbDiv);
        btn.appendChild(caption);
        btn.addEventListener('click', () => openLightbox(list, index));
        return btn;
    }

    function renderCategoryBatch(key, stepSize) {
        const list = mediaCategories[key] || [];
        const grid = document.getElementById(`grid-${key}`);
        const moreWrap = document.getElementById(`more-${key}`);
        const progressEl = document.getElementById(`progress-${key}`);
        if (!grid) return false;

        if (!list.length) {
            if (progressEl) progressEl.textContent = 'Δεν υπάρχουν διαθέσιμες εγγραφές.';
            return false;
        }

        const current = renderedCounts[key] || 0;
        const target = Math.min(list.length, current + (stepSize || PAGE_SIZE));
        const frag = document.createDocumentFragment();
        let firstNewCard = null;

        for (let i = current; i < target; i++) {
            const card = createPhotoCard(list, i);
            if (!firstNewCard) firstNewCard = card;
            frag.appendChild(card);
        }
        grid.appendChild(frag);
        renderedCounts[key] = target;

        if (progressEl) {
            progressEl.textContent = `Εμφανίζονται ${target} από ${list.length}`;
        }

        if (moreWrap) {
            moreWrap.innerHTML = '';
            const remaining = list.length - target;
            if (remaining > 0) {
                const nextCount = Math.min(PAGE_SIZE, remaining);
                const moreBtn = document.createElement('button');
                moreBtn.type = 'button';
                moreBtn.className = 'load-more-btn';
                moreBtn.textContent = `Εμφάνιση περισσότερων (+${nextCount})`;
                moreBtn.addEventListener('click', () => {
                    const addedFirst = renderCategoryBatch(key, PAGE_SIZE);
                    if (renderedCounts[key] >= list.length && addedFirst) {
                        addedFirst.focus();
                    }
                });
                moreWrap.appendChild(moreBtn);
            }
        }
        return firstNewCard || true;
    }

    function renderVideoTab() {
        const videoGrid = document.getElementById('videoGrid');
        if (!videoGrid) return false;
        const isFileProtocol = window.location.protocol === 'file:';

        if (isFileProtocol) {
            const notice = document.getElementById('videoLocalNotice');
            if (notice) notice.hidden = false;
        }

        const frag = document.createDocumentFragment();

        YOUTUBE_VIDEOS.forEach((yt) => {
            const card = document.createElement('article');
            card.className = 'video-item';

            const wrapper = document.createElement('div');
            wrapper.className = 'video-wrapper';

            if (isFileProtocol) {
                const ext = document.createElement('a');
                ext.href = yt.watchUrl;
                ext.target = '_blank';
                ext.rel = 'noopener noreferrer';
                ext.className = 'yt-facade-btn';
                ext.style.textDecoration = 'none';
                if (yt.thumb) ext.style.backgroundImage = `url('${yt.thumb}')`;

                const playSpan = document.createElement('span');
                playSpan.className = 'yt-facade-play';
                playSpan.textContent = '▶';
                const labelSpan = document.createElement('span');
                labelSpan.className = 'yt-facade-label';
                labelSpan.textContent = 'Άνοιγμα στο YouTube';
                ext.appendChild(playSpan);
                ext.appendChild(labelSpan);
                wrapper.appendChild(ext);
            } else {
                const facade = document.createElement('button');
                facade.type = 'button';
                facade.className = 'yt-facade-btn';
                facade.setAttribute('aria-label', `Φόρτωση και αναπαραγωγή: ${yt.caption}`);
                if (yt.thumb) facade.style.backgroundImage = `url('${yt.thumb}')`;

                const playSpan = document.createElement('span');
                playSpan.className = 'yt-facade-play';
                playSpan.textContent = '▶';
                const labelSpan = document.createElement('span');
                labelSpan.className = 'yt-facade-label';
                labelSpan.textContent = 'Φόρτωση & Αναπαραγωγή';
                facade.appendChild(playSpan);
                facade.appendChild(labelSpan);

                facade.addEventListener('click', () => {
                    pauseAllMediaExcept(null);
                    const iframe = document.createElement('iframe');
                    iframe.src = yt.src;
                    iframe.title = yt.caption;
                    iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
                    iframe.referrerPolicy = 'strict-origin-when-cross-origin';
                    iframe.allowFullscreen = true;
                    facade.replaceWith(iframe);
                });
                wrapper.appendChild(facade);
            }

            const footer = document.createElement('div');
            footer.className = 'video-footer';
            const caption = document.createElement('p');
            caption.className = 'video-caption';
            caption.textContent = yt.caption;
            const watchLink = document.createElement('a');
            watchLink.className = 'video-ext-link';
            watchLink.href = yt.watchUrl;
            watchLink.target = '_blank';
            watchLink.rel = 'noopener noreferrer';
            watchLink.textContent = 'Παρακολούθηση στο YouTube →';

            footer.appendChild(caption);
            footer.appendChild(watchLink);
            card.appendChild(wrapper);
            card.appendChild(footer);
            frag.appendChild(card);
        });

        const allLocalVideos = EXISTING_LOCAL_VIDEOS.concat(window.NEW_LOCAL_VIDEOS || []);
        allLocalVideos.forEach((vid) => {
            const card = document.createElement('article');
            card.className = 'video-item';

            const video = document.createElement('video');
            video.controls = true;
            video.preload = 'none';
            const source = document.createElement('source');
            source.src = vid.src;
            source.type = 'video/mp4';
            video.appendChild(source);
            video.addEventListener('play', () => pauseAllMediaExcept(video));

            const footer = document.createElement('div');
            footer.className = 'video-footer';
            const caption = document.createElement('p');
            caption.className = 'video-caption';
            caption.textContent = vid.name;
            footer.appendChild(caption);

            card.appendChild(video);
            card.appendChild(footer);
            frag.appendChild(card);
        });

        videoGrid.appendChild(frag);
        return true;
    }

    function initTabContent(key) {
        if (initializedTabs[key]) return;
        const ok = key === 'video' ? renderVideoTab() : renderCategoryBatch(key, PAGE_SIZE);
        if (ok) initializedTabs[key] = true;
    }

    ['nature', 'agiografies', 'team', 'maps'].forEach((key) => {
        const countEl = document.getElementById(`count-${key}`);
        if (countEl) {
            countEl.textContent = (mediaCategories[key] || []).length;
        }
    });
    const videoCountEl = document.getElementById('count-video');
    if (videoCountEl) {
        videoCountEl.textContent =
            YOUTUBE_VIDEOS.length + EXISTING_LOCAL_VIDEOS.length + (window.NEW_LOCAL_VIDEOS || []).length;
    }

    const tabButtons = Array.from(document.querySelectorAll('.media-tab-btn'));

    function activateTab(btn, shouldFocus) {
        const tab = btn.dataset.tab;
        tabButtons.forEach((b) => {
            const active = b === btn;
            b.classList.toggle('active', active);
            b.setAttribute('aria-selected', active ? 'true' : 'false');
            b.setAttribute('tabindex', active ? '0' : '-1');
        });
        document.querySelectorAll('.media-panel').forEach((panel) => {
            panel.hidden = panel.id !== `panel-${tab}`;
        });
        initTabContent(tab);
        if (shouldFocus) btn.focus();
    }

    tabButtons.forEach((btn, idx) => {
        btn.addEventListener('click', () => activateTab(btn, false));
        btn.addEventListener('keydown', (e) => {
            let nextIdx = -1;
            if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabButtons.length;
            else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabButtons.length) % tabButtons.length;
            else if (e.key === 'Home') nextIdx = 0;
            else if (e.key === 'End') nextIdx = tabButtons.length - 1;
            if (nextIdx >= 0) {
                e.preventDefault();
                activateTab(tabButtons[nextIdx], true);
            }
        });
    });

    if (tabButtons.length) {
        initTabContent('nature');
    }

    // ===== 7. Collapsible Ecclesiastical Chant Player (Zero initial preload) =====
    const chantPlayer = document.getElementById('chantPlayer');
    const musicToggle = document.getElementById('musicToggle');
    const iconPlay = document.getElementById('iconPlay');
    const iconPause = document.getElementById('iconPause');
    const chantVolume = document.getElementById('chantVolume');
    const chantSeek = document.getElementById('chantSeek');
    const chantTime = document.getElementById('chantTime');
    const chantCollapseBtn = document.getElementById('chantCollapseBtn');
    const chantError = document.getElementById('chantError');

    function formatTime(sec) {
        if (!Number.isFinite(sec) || sec < 0) return '0:00';
        const m = Math.floor(sec / 60);
        const s = Math.floor(sec % 60);
        return `${m}:${s < 10 ? '0' : ''}${s}`;
    }

    function updateMusicUI(isPlaying) {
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
            if (chantTime) {
                chantTime.textContent = `${formatTime(bgMusic.currentTime)} / ${formatTime(bgMusic.duration)}`;
            }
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
            updateMusicUI(true);
        });
        bgMusic.addEventListener('pause', () => updateMusicUI(false));
        bgMusic.addEventListener('ended', () => updateMusicUI(false));
        bgMusic.addEventListener('error', () => {
            updateMusicUI(false);
            if (chantError) {
                chantError.textContent = 'Αδυναμία φόρτωσης του ψαλμού.';
                chantError.hidden = false;
            }
        });

        musicToggle.addEventListener('click', () => {
            if (chantError) chantError.hidden = true;
            if (bgMusic.paused) {
                pauseAllMediaExcept(bgMusic);
                const p = bgMusic.play();
                if (p && typeof p.catch === 'function') {
                    p.catch(() => {
                        updateMusicUI(false);
                        if (chantError) {
                            chantError.textContent = 'Αδυναμία αναπαραγωγής από τον browser.';
                            chantError.hidden = false;
                        }
                    });
                }
            } else {
                bgMusic.pause();
            }
        });
    }

    if (chantCollapseBtn && chantPlayer) {
        chantCollapseBtn.addEventListener('click', () => {
            const collapsed = chantPlayer.classList.toggle('collapsed');
            chantCollapseBtn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
            chantCollapseBtn.setAttribute('aria-label', collapsed ? 'Ανάπτυξη player' : 'Σύμπτυξη player');
            chantCollapseBtn.textContent = collapsed ? '+' : '−';
        });
    }
})();
