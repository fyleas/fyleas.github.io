import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve('.');

function createStorage() {
    const map = new Map();
    return {
        get length() { return map.size; },
        key: (idx) => Array.from(map.keys())[idx] ?? null,
        getItem: (k) => (map.has(k) ? map.get(k) : null),
        setItem: (k, v) => { map.set(k, String(v)); },
        removeItem: (k) => { map.delete(k); },
        clear: () => { map.clear(); },
        _dump: () => Object.fromEntries(map.entries())
    };
}

function loadSyncRuntime(opts = {}) {
    const ls = createStorage();
    const ss = createStorage();
    const listeners = new Map();
    const docEl = { classList: { toggle: () => {} }, dataset: {}, style: {} };
    let authCb = null;
    const mockImport = async (modName) => {
        if (modName === 'firebase-app') {
            return { getApps: () => [], getApp: () => ({}), initializeApp: () => ({}) };
        }
        if (modName === 'firebase-auth') {
            return {
                getAuth: () => ({}),
                onAuthStateChanged: (_auth, cb) => { authCb = cb; return () => {}; },
                browserSessionPersistence: 'SESSION',
                browserLocalPersistence: 'LOCAL',
                setPersistence: async () => {},
                GoogleAuthProvider: class GoogleAuthProvider { setCustomParameters() {} },
                signInWithPopup: async () => ({ user: opts.initialUser || { uid: 'u-test' } }),
                signOut: async () => { if (authCb) authCb(null); }
            };
        }
        throw new Error(`Unexpected mock import: ${modName}`);
    };
    const unrefTimeout = (fn, ms, ...args) => {
        const t = setTimeout(fn, ms, ...args);
        if (t && typeof t.unref === 'function') t.unref();
        return t;
    };
    const ctx = {
        console, setTimeout: unrefTimeout, clearTimeout, setInterval, clearInterval, Promise, JSON, Math, Date, Array, Object, Set, Map, RegExp, URL, Number, Boolean, String, Error, Intl, Symbol, AbortController,
        __mockImport: mockImport,
        Blob: class Blob { constructor(parts = []) { this.parts = parts; } },
        requestAnimationFrame: (fn) => setTimeout(fn, 0),
        cancelAnimationFrame: (id) => clearTimeout(id),
        CustomEvent: class CustomEvent { constructor(type, init = {}) { this.type = type; this.detail = init.detail; } },
        location: { href: 'https://fyleas.github.io/index.html', origin: 'https://fyleas.github.io', pathname: '/index.html', search: '', hash: '', protocol: 'https:' },
        navigator: { onLine: true },
        localStorage: ls,
        sessionStorage: ss,
        document: {
            readyState: 'complete',
            documentElement: docEl,
            body: { dataset: { siteRoot: './' }, classList: { toggle: () => {}, add: () => {}, remove: () => {} } },
            getElementById: () => null,
            querySelector: () => null,
            querySelectorAll: () => [],
            addEventListener: (t, fn) => {
                if (!listeners.has(t)) listeners.set(t, []);
                listeners.get(t).push(fn);
            },
            removeEventListener: (t, fn) => {
                if (!listeners.has(t)) return;
                listeners.set(t, listeners.get(t).filter((x) => x !== fn));
            }
        },
        window: null
    };
    ctx.window = ctx;
    ctx.self = ctx;
    ctx.addEventListener = ctx.document.addEventListener;
    ctx.removeEventListener = ctx.document.removeEventListener;
    ctx.dispatchEvent = (ev) => {
        (listeners.get(ev.type) || []).forEach((fn) => fn(ev));
        return true;
    };
    vm.createContext(ctx);
    const runFile = (rel) => {
        let code = fs.readFileSync(path.join(ROOT, 'js', rel), 'utf8');
        if (rel === 'athos_account.js') {
            code = code.replace(/import\(`\$\{base\}\/(firebase-[^`]+)\.js`\)/g, 'window.__mockImport("$1")');
        }
        vm.runInContext(code, ctx);
    };
    const runDataFile = (rel) => {
        const code = fs.readFileSync(path.join(ROOT, 'data', rel), 'utf8');
        vm.runInContext(code, ctx);
    };
    if (opts.withData) {
        runDataFile('eortologio-gr.js');
        runDataFile('athos_places.js');
        runDataFile('relationships.js');
        runDataFile('trails.js');
    }
    runFile('athos_account.js');
    runFile('athos_core_sync.js');
    if (opts.withLive) runFile('athos_live.js');
    if (opts.withCalendar) runFile('athos_calendar.js');
    if (opts.withWorkspace) runFile('athos_workspace.js');
    if (opts.withCompanion) runFile('athos_companion.js');
    if (opts.withHub) runFile('athos_hub.js');
    if (opts.withGrowth) runFile('athos_growth.js');
    if (opts.withLocation) runFile('athos_location.js');
    const signInAs = async (uid) => {
        const p = ctx.AthosAccount.bootAuthObserver();
        for (let i = 0; i < 30 && !authCb; i++) await new Promise((r) => setTimeout(r, 1));
        if (!authCb) throw new Error('Mock authCb was not registered by bootAuthObserver');
        authCb({ uid });
        await p;
        assert.equal(ctx.AthosAccount.isSignedIn(), true);
    };
    return { ctx, ls, ss, listeners, signInAs };
}

// 1. Bidirectional language/timezone sync, dirty preferences protection, and trip tombstones merge
{
    const { ctx } = loadSyncRuntime();
    const { AthosAccount: acc, AthosCore: core } = ctx;

    core.savePrefs({ ...core.getDefaultPrefs(), language: 'en', timezone: 'local' }, false);
    core.applyCloudSnapshot({
        preferences: { revision: 2, calendar: 'old', fontScale: 'normal', theme: 'byzantine-dark', language: 'el', timezone: 'Europe/Athens', trackCheckpoints: false, homeOrder: core.DEFAULT_HOME_ORDER, syncCategories: core.getDefaultPrefs().syncCategories }
    }, ['preferences']);
    const afterPref = core.readPrefs();
    assert.equal(afterPref.language, 'el', 'Cloud language el must restore over local en');
    assert.equal(afterPref.timezone, 'Europe/Athens', 'Cloud timezone Europe/Athens must restore over local');

    // Simulate concurrent dirty preferences edit during cloud pull (dirtySlots=['preferences'])
    const origReadDirty = acc.readDirtySlots;
    acc.readDirtySlots = () => ['preferences'];
    core.savePrefs({ ...afterPref, theme: 'high-contrast', language: 'en' }, false);
    core.applyCloudSnapshot({
        preferences: { revision: 3, calendar: 'old', fontScale: 'normal', theme: 'byzantine-dark', language: 'el', timezone: 'Europe/Athens', trackCheckpoints: false, homeOrder: core.DEFAULT_HOME_ORDER, syncCategories: core.getDefaultPrefs().syncCategories }
    }, ['preferences']);
    acc.readDirtySlots = origReadDirty;
    const afterDirty = core.readPrefs();
    assert.equal(afterDirty.theme, 'high-contrast', 'Dirty local theme must not be clobbered by concurrent pull');
    assert.equal(afterDirty.language, 'en', 'Dirty local language must not be clobbered by concurrent pull');

    // Trips tombstones three-way merge must NOT resurrect removed monastery stop!
    const mergedTrips = core.computePureSlotMerge('trips', {
        currentTrip: { arrival: '2026-12-10', departure: '2026-12-13', placeIds: ['moni-01', 'moni-02'], monis: ['moni-01', 'moni-02'], itinerary: [], checks: [] },
        history: []
    }, {
        currentTrip: { arrival: '2026-12-10', departure: '2026-12-13', placeIds: ['moni-02'], monis: ['moni-02'], itinerary: [], checks: [] },
        history: []
    }, {
        tombs: { tripPlaceIds: ['moni-01'] },
        prevSyncedIds: { tripPlaces: ['moni-01', 'moni-02'] },
        localDirtySlots: ['trips']
    });
    assert.deepEqual(mergedTrips.currentTrip.placeIds, ['moni-02'], 'Removed monastery in trips must stay deleted');
}

// 2. Deleted remote doc revision reset: push to missing server doc writes revision 1 (never 21)
{
    const { ctx } = loadSyncRuntime();
    const { AthosAccount: acc, AthosCore: core } = ctx;
    const writtenPayloads = [];
    acc.getUser = () => ({ uid: 'u-test' });
    acc.isStale = () => false;
    acc.readRaw = (k) => (k === 'athos-firebase-sync-consent' ? '1' : null);
    acc.readDirtySlots = () => ['bookmarks'];
    core.saveRevs({ bookmarks: 20 });
    acc.loadFirebaseFirestoreSdk = async () => ({
        db: {},
        fsMod: {
            doc: (_db, _u, _uid, _s, slot) => ({ slot }),
            serverTimestamp: () => 'SERVER_TS',
            runTransaction: async (_db, fn) => fn({
                get: async () => ({ exists: () => false }), // Remote document was deleted!
                set: (ref, data) => writtenPayloads.push({ slot: ref.slot, data })
            })
        }
    });
    await core.syncWithFirestore('push', { uid: 'u-test', epoch: acc.getEpoch() });
    const bmWrite = writtenPayloads.find((p) => p.slot === 'bookmarks');
    assert.ok(bmWrite, 'bookmarks slot must be written');
    assert.equal(bmWrite.data.revision, 1, 'Recreated missing remote doc must start at revision 1');
    assert.ok(writtenPayloads.every((p) => p.data.revision === 1), 'All missing remote slots must start at revision 1');
}

// 3. Shared device mode flag + Storage persistence
{
    const { ctx, ls, ss } = loadSyncRuntime();
    ctx.AthosAccount.setSharedDevice(true);
    assert.equal(ctx.AthosAccount.isSharedDevice(), true);
    assert.equal(ss.getItem('athos-firebase-device-mode'), '1');
    assert.equal(ls.getItem('athos-firebase-device-mode'), '1');
    ctx.AthosAccount.setSharedDevice(false);
    assert.equal(ctx.AthosAccount.isSharedDevice(), false);
    assert.equal(ss.getItem('athos-firebase-device-mode'), null);
}

// 4. All precache URLs listed in sw.js exist on disk
{
    const swText = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
    const m = swText.match(/const PRECACHE_URLS = \[([\s\S]*?)\];/);
    assert.ok(m, 'PRECACHE_URLS array must exist in sw.js');
    const urls = Array.from(m[1].matchAll(/'([^']+)'/g)).map((x) => x[1]);
    assert.ok(urls.length >= 40, 'Expected full precache URL list');
    for (const u of urls) {
        const clean = u === './' ? 'index.html' : u.replace(/^\.\//, '');
        assert.ok(fs.existsSync(path.join(ROOT, clean)), `Missing precache asset on disk: ${u}`);
    }
}

// 5. Itinerary key uniqueness (F-08) & calendar tie-merge union of exceptions/overrides (F-11)
{
    const { ctx } = loadSyncRuntime();
    const { AthosCore: core } = ctx;

    const mergedTrips = core.computePureSlotMerge('trips', {
        currentTrip: {
            arrival: '2026-10-01', departure: '2026-10-04',
            placeIds: ['moni-01', 'moni-02'],
            itinerary: [
                { placeId: 'moni-01', date: '2026-10-01', label: 'Μεγίστη Λαύρα (Άφιξη)' }
            ]
        },
        history: []
    }, {
        currentTrip: {
            arrival: '2026-10-01', departure: '2026-10-04',
            placeIds: ['moni-01', 'moni-02'],
            itinerary: [
                { placeId: 'moni-01', date: '2026-10-03', label: 'Μεγίστη Λαύρα (Επιστροφή)' }
            ]
        },
        history: []
    }, { localDirtySlots: ['trips'] });
    assert.equal(mergedTrips.currentTrip.itinerary.length, 2, 'Two visits to same monastery on different dates must not overwrite each other');

    const mergedCal = core.computePureSlotMerge('calendar', {
        events: [{
            id: 'ev-1', title: 'Remote Title', date: '2026-05-31', recurrence: 'monthly',
            exceptions: ['2026-06-30'],
            overrides: { '2026-07-31': { title: 'July Remote' } },
            updatedRev: 2
        }]
    }, {
        events: [{
            id: 'ev-1', title: 'Local Title', date: '2026-05-31', recurrence: 'monthly',
            exceptions: ['2026-08-31'],
            overrides: { '2026-09-30': { title: 'Sept Local' } },
            updatedRev: 2
        }]
    }, { localDirtySlots: ['calendar'] });
    assert.equal(mergedCal.events.length, 1);
    assert.ok(mergedCal.events[0].exceptions.includes('2026-06-30') && mergedCal.events[0].exceptions.includes('2026-08-31'), 'Tie-merge must union exceptions');
    assert.equal(mergedCal.events[0].overrides['2026-07-31'].title, 'July Remote', 'Tie-merge must preserve remote override');
    assert.equal(mergedCal.events[0].overrides['2026-09-30'].title, 'Sept Local', 'Tie-merge must preserve local override');
}

// 6. Calendar hard caps (F-09, F-10) & RFC 5545 ICS completeness (F-12)
{
    const { ctx, signInAs } = loadSyncRuntime({ withLive: true, withCalendar: true });
    await signInAs('u-cal');
    const { AthosPersonalCalendar: cal } = ctx;

    const seed = [];
    for (let i = 0; i < 150; i++) {
        seed.push({ id: `seed-${i}`, title: `Event ${i}`, date: '2026-06-01', allDay: true, recurrence: 'none' });
    }
    assert.equal(cal.writeEvents(seed).ok, true);
    const over150 = cal.saveEvent({ title: '151st Event', date: '2026-06-02', allDay: true });
    assert.equal(over150.ok, false, 'Saving 151st calendar event must fail explicitly instead of silently evicting');
    assert.equal(cal.readRawEvents().length, 150);

    // Exceptions cap (40) & Overrides cap (20)
    const series = {
        id: 'series-cap',
        title: 'Κανόνας 31ης / 29ης',
        date: '2024-02-29',
        recurrence: 'yearly',
        allDay: false,
        startTime: '22:00',
        endTime: '02:00',
        exceptions: Array.from({ length: 40 }, (_, i) => `20${30 + Math.floor(i / 10)}-02-28`),
        overrides: Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`${2040 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}-15`, { title: `Ov ${i}` }]))
    };
    series.exceptions = Array.from({ length: 40 }, (_, i) => `2026-${String(Math.floor(i / 28) + 1).padStart(2, '0')}-${String((i % 28) + 1).padStart(2, '0')}`);
    assert.equal(cal.writeEvents([series]).ok, true);
    const exFail = cal.deleteOccurrence('series-cap', '2026-04-10');
    assert.equal(exFail.ok, false, '41st exception must be rejected explicitly');
    const ovFail = cal.saveOccurrenceOverride('series-cap', '2027-02-28', { title: 'Ov 21' });
    assert.equal(ovFail.ok, false, '21st override must be rejected explicitly');

    // ICS export fidelity (F-12)
    const ics = cal.buildIcsContent([
        {
            id: 'multi-timed',
            title: 'Αγρυπνία',
            date: '2026-11-20',
            endDate: '2026-11-21',
            allDay: false,
            startTime: '21:00',
            endTime: '04:00',
            tz: 'Europe/Athens',
            recurrence: 'none',
            category: 'pilgrimage'
        },
        {
            id: 'monthly-31',
            title: 'Μηνιαία 31η',
            date: '2026-01-31',
            allDay: true,
            recurrence: 'monthly',
            exceptions: ['2026-02-28'],
            overrides: { '2026-04-30': { title: 'Ειδική ημέρα', allDay: true } },
            category: 'reminder'
        },
        {
            id: 'leap-29',
            title: '29 Φεβ',
            date: '2024-02-29',
            allDay: true,
            recurrence: 'yearly',
            category: 'anniversary'
        }
    ]);
    assert.ok(ics.includes('DTEND;TZID=Europe/Athens:20261121T040000'), 'Multi-day timed event must use endDate in DTEND');
    assert.ok(ics.includes('RRULE:FREQ=MONTHLY;BYMONTHDAY=28,29,30,31;BYSETPOS=-1'), 'Monthly 31st rule must match end-of-month clamping');
    assert.ok(ics.includes('RRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=28,29;BYSETPOS=-1'), 'Yearly Feb 29 must match Feb 28 fallback rule');
    assert.ok(ics.includes('RECURRENCE-ID;VALUE=DATE:20260430') && ics.includes('SUMMARY:Ειδική ημέρα'), 'Occurrence overrides must export via RECURRENCE-ID VEVENT');
}

// 7. Backup restore validation, atomic rollback & stale UID check (F-22, F-23, F-24)
{
    const { ctx, signInAs } = loadSyncRuntime({ withLive: true, withCalendar: true, withWorkspace: true });
    await signInAs('u-bkp');
    const { AthosAccount: acc, AthosBackup: backup } = ctx;
    const ep = acc.getEpoch();

    // Seed original follow list
    acc.writeKey('athos-followed-monasteries-v1', ['moni-01'], 'follows');

    // Invalid payload rejected cleanly (F-22)
    assert.equal(backup.importPayload({ unrelated: true }, 'u-bkp', ep).ok, false);
    assert.deepEqual(acc.readKey('athos-followed-monasteries-v1', []), ['moni-01']);

    // Stale epoch rejected cleanly (F-24)
    assert.equal(backup.importPayload({ followedMonasteries: ['moni-02'] }, 'u-bkp', ep + 99).ok, false);
    assert.deepEqual(acc.readKey('athos-followed-monasteries-v1', []), ['moni-01']);

    // Atomic rollback if a later write fails (F-23)
    const origWrite = acc.writeKey;
    acc.writeKey = (k, val, slot, sc) => {
        if (k === 'athos-my-map-v1') return { ok: false, error: 'Simulated quota full' };
        return origWrite(k, val, slot, sc);
    };
    const rbRes = backup.importPayload({
        followedMonasteries: ['moni-05', 'moni-06'],
        mapMarks: { visited: ['moni-05'], want: [] }
    }, 'u-bkp', ep);
    acc.writeKey = origWrite;
    assert.equal(rbRes.ok, false);
    assert.equal(rbRes.rolledBack, true, 'Write failure mid-backup must trigger atomic rollback');
    assert.deepEqual(acc.readKey('athos-followed-monasteries-v1', []), ['moni-01'], 'Rollback must restore original monastery follows');
}

// 8. Scoped cross-tab storage event dispatch (F-32) & unified bookmark limit 100 (F-25)
{
    const { ctx, signInAs } = loadSyncRuntime({ withLive: true });
    const { AthosLibrary: lib, dispatchEvent } = ctx;

    const fired = [];
    ctx.addEventListener('athos:calendar-updated', () => fired.push('calendar'));
    ctx.addEventListener('athos:library-updated', () => fired.push('library'));
    ctx.addEventListener('athos:follows-updated', () => fired.push('follows'));
    ctx.addEventListener('athos:account-changed', () => fired.push('account'));

    await signInAs('abc');
    fired.length = 0;
    dispatchEvent({ type: 'storage', key: 'athos-u-abc:athos-personal-events-v1', newValue: '[]' });
    assert.deepEqual(fired, ['calendar'], 'Cross-tab storage edit on calendar key must dispatch ONLY athos:calendar-updated');

    await signInAs('u-bm');
    for (let i = 0; i < 100; i++) {
        const r = lib.save({ id: `bm-${i}`, title: `Title ${i}` });
        assert.equal(r.ok, true);
    }
    const over100 = lib.save({ id: 'bm-over', title: '101st bookmark' });
    assert.equal(over100.ok, false, 'Bookmark limit must enforce 100 matching Firestore rules');
}

// 9. Every SPA module with onMount registers cleanup hook (F-28)
{
    for (const file of [
        'athos_analogion.js', 'athos_calendar.js', 'athos_companion.js', 'athos_growth.js',
        'athos_guide.js', 'athos_hub.js', 'athos_live.js', 'athos_location.js',
        'athos_parish_gospel.js', 'athos_workspace.js'
    ]) {
        const src = fs.readFileSync(path.join(ROOT, 'js', file), 'utf8');
        assert.ok(src.includes('onUnmount'), `${file} must register onUnmount`);
        assert.ok(src.includes('__ATHOS_UNMOUNTS'), `${file} must register __ATHOS_UNMOUNTS fallback cleanup`);
    }
}

// 13. Per-field calendar LWW merge (F-34), honest backup skip reporting & rollback verification (F-33/F-23), strict SW core precache (F-36) & quiet cross-tab bookkeeping (F-32)
{
    const { ctx, signInAs } = loadSyncRuntime({ withLive: true, withCalendar: true, withWorkspace: true });
    await signInAs('u-f34');
    const { AthosAccount: acc, AthosCore: core, AthosBackup: backup, dispatchEvent } = ctx;

    // F-34: Desktop changes time (fieldRevs.time=6) while Mobile changes title (fieldRevs.title=6), both updatedRev=6
    const mergedCal = core.computePureSlotMerge('calendar', {
        events: [{
            id: 'ev-split', title: 'Νέος Τίτλος Κινητού', date: '2026-09-10', endDate: '',
            allDay: false, startTime: '09:00', endTime: '10:00', category: 'custom', color: '#b99a58', recurrence: 'none',
            updatedRev: 6, fieldRevs: { title: 6, date: 1, time: 1, meta: 1 }
        }]
    }, {
        events: [{
            id: 'ev-split', title: 'Παλαιός Τίτλος', date: '2026-09-10', endDate: '',
            allDay: false, startTime: '14:00', endTime: '15:30', category: 'custom', color: '#b99a58', recurrence: 'none',
            updatedRev: 6, fieldRevs: { title: 1, date: 1, time: 6, meta: 1 }
        }]
    }, { localDirtySlots: ['calendar'] });
    assert.equal(mergedCal.events[0].title, 'Νέος Τίτλος Κινητού', 'Remote newer title must win at rev tie');
    assert.equal(mergedCal.events[0].startTime, '14:00', 'Local newer time must win at rev tie');
    assert.equal(mergedCal.events[0].endTime, '15:30', 'Local newer endTime must win at rev tie');

    // F-33 / F-23: Backup skip reporting + rollback failure surfacing
    const skipRes = backup.importPayload({
        library: [
            { id: 'b1', title: 'Valid Item' },
            { id: 'b2', title: '' } // Invalid empty title -> counted in skippedCount!
        ]
    }, 'u-f34', acc.getEpoch());
    assert.equal(skipRes.ok, true);
    assert.equal(skipRes.skippedCount, 1, 'Backup import must report skipped invalid entries instead of hiding them');
    assert.ok(skipRes.skippedReasons.length >= 1);

    // F-32: Internal bookkeeping storage keys fire zero cross-tab UI blasts
    const internalFired = [];
    ctx.addEventListener('athos:account-changed', () => internalFired.push('account'));
    ctx.addEventListener('athos:library-updated', () => internalFired.push('library'));
    dispatchEvent({ type: 'storage', key: 'athos-u-f34:athos-ws-revs-v1', newValue: '{}' });
    dispatchEvent({ type: 'storage', key: 'athos-u-f34:athos-ws-dirty-slots-v1', newValue: '[]' });
    assert.deepEqual(internalFired, [], 'Internal sync bookkeeping keys must not broadcast account/UI events across tabs');

    // F-35 / F-36: Verify sw.js enforces mandatory core cache.addAll and activePackScope isolation
    const swSrc = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
    assert.ok(swSrc.includes('cache.addAll(coreUrls)'), 'sw.js must require mandatory core shell precache');
    assert.ok(swSrc.includes('packCacheName(activePackScope)'), 'sw.js must scope offline lookup to activePackScope');
}

// 10. Single-day inverted endTime < startTime rejection (15.5) & structured fasting booleans (17.2)
{
    const { ctx, signInAs } = loadSyncRuntime({ withLive: true, withCalendar: true });
    await signInAs('u-time');
    const { AthosPersonalCalendar: cal, AthosContext: actx } = ctx;

    const invTime = cal.saveEvent({ title: 'Bad Time', date: '2026-07-10', allDay: false, startTime: '18:00', endTime: '09:00' });
    assert.equal(invTime.ok, false, 'Single-day event with endTime < startTime must be rejected');

    const invDate = cal.saveEvent({ title: 'Bad Date', date: '2026-07-10', endDate: '2026-07-08', allDay: true });
    assert.equal(invDate.ok, false, 'Event with endDate < date must be rejected');

    const fastObj = actx.translateFastInfo({
        provider: 'orthocal',
        entry: { value: { fast_level: 2, fast_level_desc: 'Fast', fast_exception_desc: '', fast_abstentions: ['meat', 'dairy', 'oil'] } }
    });
    assert.equal(fastObj.allowMeat, false);
    assert.equal(fastObj.allowDairy, false);
    assert.equal(fastObj.allowOil, false);
    assert.equal(fastObj.noOil, true);
}

// 11. MealPlan.days cross-device merge by date (17.3) & backup schemaVersion guard (18.1)
{
    const { ctx, signInAs } = loadSyncRuntime({ withLive: true, withCalendar: true, withWorkspace: true });
    await signInAs('u-mp');
    const { AthosAccount: acc, AthosCore: core, AthosBackup: backup } = ctx;

    const mergedFollows = core.computePureSlotMerge('follows', {
        monasteries: [], feasts: [], mapMarks: { visited: [], want: [] }, churches: [], recipes: [], newsRead: [],
        mealPlan: { servings: 4, planStartDate: '2026-12-07', days: [{ date: '2026-12-07', recipeId: 'rec-1', title: 'Φακές' }], checkedItems: ['φακές'] }
    }, {
        monasteries: [], feasts: [], mapMarks: { visited: [], want: [] }, churches: [], recipes: [], newsRead: [],
        mealPlan: { servings: 4, planStartDate: '2026-12-07', days: [{ date: '2026-12-08', recipeId: 'rec-2', title: 'Ρεβίθια' }], checkedItems: ['ρεβίθια'] }
    }, { localDirtySlots: ['follows'] });

    assert.equal(mergedFollows.mealPlan.days.length, 2, 'mealPlan.days must merge entries across dates');
    assert.equal(mergedFollows.mealPlan.days[0].date, '2026-12-07');
    assert.equal(mergedFollows.mealPlan.days[1].date, '2026-12-08');
    assert.ok(mergedFollows.mealPlan.checkedItems.includes('φακές') && mergedFollows.mealPlan.checkedItems.includes('ρεβίθια'));

    const badVer = backup.importPayload({ schemaVersion: '99.0', followedMonasteries: ['moni-01'] }, 'u-mp', acc.getEpoch());
    assert.equal(badVer.ok, false, 'Incompatible future schemaVersion must be rejected');
}

// 12. Headless bookmark/history note stripping (Sec 10), binding KEY_REGISTRY (Sec 5), FIFO cloud queue (Sec 13), user isolation (Sec 16), fail-safe sharedDevice (Sec 14) & same-day feasts (Sec 11.2)
{
    const { ctx, ls, ss, signInAs } = loadSyncRuntime(); // Deliberately NO athos_live.js!
    const { AthosAccount: acc, AthosCore: core } = ctx;
    await signInAs('user-A');

    // Strip private `note` even when AthosLibrary module is NOT loaded
    acc.writeKey('athos-library-v2', [{ id: 'bm-1', type: 'Σημείωση', title: 'Test', note: 'TOP_SECRET_NOTE' }]);
    acc.writeKey('athos-trips-history-v1', [{ id: 't-1', arrival: '2026-10-01', departure: '2026-10-03', placeIds: ['moni-01'], note: 'PRIVATE_NOTE' }]);
    const snap = core.localSnapshotForUpload();
    assert.equal(snap.bookmarks.items.length, 1);
    assert.equal('note' in snap.bookmarks.items[0], false, 'Bookmark note MUST be stripped headless without AthosLibrary');
    assert.equal('note' in snap.trips.history[0], false, 'Trip history note MUST be stripped');
    assert.equal(core.serializeKeyForCloud('athos-family-feasts-v1', [{ id: 'f1' }]), null, 'Local-only key must serialize to null');

    // User isolation: A saves follows & English prefs -> B signs in -> B sees clean empty state -> A returns & recovers
    acc.writeKey('athos-followed-monasteries-v1', ['moni-01'], 'follows');
    core.savePrefs({ ...core.getDefaultPrefs(), language: 'en' });
    await signInAs('user-B');
    assert.deepEqual(acc.readKey('athos-followed-monasteries-v1', []), [], 'User B must NOT see User A follows');
    assert.equal(core.readPrefs().language, 'el', 'User B must NOT inherit User A language');
    await signInAs('user-A');
    assert.deepEqual(acc.readKey('athos-followed-monasteries-v1', []), ['moni-01'], 'User A must recover own follows');
    assert.equal(core.readPrefs().language, 'en', 'User A must recover own language');

    // Fail-safe setSharedDevice:
    // 1) If Firebase setPersistence rejects, sharedDeviceMode MUST stay false & localStorage intact
    acc.loadFirebaseAuthSdk = async () => ({
        auth: {},
        authMod: {
            browserSessionPersistence: 'SESSION',
            browserLocalPersistence: 'LOCAL',
            setPersistence: async () => { throw new Error('network-error'); }
        }
    });
    const failPers = acc.setSharedDevice(true);
    const failPersOk = await failPers.persistencePromise;
    assert.equal(failPersOk, false, 'Failed setPersistence must resolve false');
    assert.equal(acc.isSharedDevice(), false, 'sharedDeviceMode must stay false on persistence failure');
    assert.deepEqual(acc.readKey('athos-followed-monasteries-v1', []), ['moni-01'], 'Original localStorage data must remain intact');

    // 2) If setPersistence succeeds but sessionStorage throws quota error, rollback & revert persistence
    let revertedToLocal = false;
    acc.loadFirebaseAuthSdk = async () => ({
        auth: {},
        authMod: {
            browserSessionPersistence: 'SESSION',
            browserLocalPersistence: 'LOCAL',
            setPersistence: async (_a, p) => { if (p === 'LOCAL') revertedToLocal = true; }
        }
    });
    const origSsSet = ss.setItem;
    ss.setItem = () => { throw new Error('QuotaExceededError'); };
    const failShared = acc.setSharedDevice(true);
    const failSharedOk = await failShared.persistencePromise;
    ss.setItem = origSsSet;
    assert.equal(failSharedOk, false, 'Failed storage migration must resolve false');
    assert.equal(acc.isSharedDevice(), false, 'sharedDeviceMode must stay false on failed migration');
    assert.equal(revertedToLocal, true, 'Firebase persistence must revert on failed storage migration');
    assert.deepEqual(acc.readKey('athos-followed-monasteries-v1', []), ['moni-01'], 'Original localStorage data must remain intact');

    // Two distinct saints on same mmdd+cal must coexist via canonical feastSig
    const mergedFeasts = core.computePureSlotMerge('follows', {
        monasteries: [], mapMarks: { visited: [], want: [] }, churches: [], recipes: [], newsRead: [],
        feasts: [{ id: 'f-a', title: 'Αγίου Νικολάου', mmdd: '12-06', cal: 'new' }]
    }, {
        monasteries: [], mapMarks: { visited: [], want: [] }, churches: [], recipes: [], newsRead: [],
        feasts: [{ id: 'f-b', title: 'Άγιος Θεόφιλος (τοπική)', mmdd: '12-06', cal: 'new' }]
    }, { localDirtySlots: ['follows'] });
    assert.equal(mergedFeasts.feasts.length, 2, 'Two different saints on the same day/calendar must both be preserved');

    // FIFO Cloud Operation Queue serialization: overlapping sync + exclusive op NEVER interleave
    let concurrentActive = 0;
    let maxConcurrent = 0;
    const order = [];
    acc.writeKey('athos-firebase-sync-consent', '1');
    acc.loadFirebaseFirestoreSdk = async () => ({
        db: {},
        fsMod: {
            doc: (_db, _u, _uid, _s, slot) => ({ slot }),
            serverTimestamp: () => 'TS',
            runTransaction: async (_db, fn) => {
                concurrentActive++;
                maxConcurrent = Math.max(maxConcurrent, concurrentActive);
                order.push('sync-start');
                await new Promise((r) => setTimeout(r, 15));
                const r = await fn({ get: async () => ({ exists: () => false }), set: () => {} });
                order.push('sync-end');
                concurrentActive--;
                return r;
            }
        }
    });
    const s1 = core.syncWithFirestore('push', { uid: 'user-A', epoch: acc.getEpoch() });
    const s2 = core.syncWithFirestore('push', { uid: 'user-A', epoch: acc.getEpoch() });
    await Promise.all([s1, s2]);
    assert.equal(maxConcurrent, 1, 'Overlapping syncs MUST serialize strictly one at a time');
    assert.deepEqual(order, ['sync-start', 'sync-end', 'sync-start', 'sync-end']);

    order.length = 0;
    const p1 = core.syncWithFirestore('push', { uid: 'user-A', epoch: acc.getEpoch() });
    const p2 = core.runExclusiveCloudOp(async () => {
        concurrentActive++;
        maxConcurrent = Math.max(maxConcurrent, concurrentActive);
        order.push('excl-start');
        await new Promise((r) => setTimeout(r, 10));
        order.push('excl-end');
        concurrentActive--;
        return 'DONE';
    });
    const p3 = core.syncWithFirestore('push', { uid: 'user-A', epoch: acc.getEpoch() });
    const [r1, r2, r3] = await Promise.all([p1, p2, p3]);
    assert.equal(maxConcurrent, 1, 'Cloud operations MUST serialize strictly one at a time (FIFO queue)');
    assert.equal(r1.reason, 'aborted', 'Queued stale sync superseded by exclusive op must abort cleanly before Firestore');
    assert.equal(r2, 'DONE');
    assert.equal(r3.ok, true);
    assert.deepEqual(order, ['excl-start', 'excl-end', 'sync-start', 'sync-end']);
}

// 13. Cloud control dataGeneration blocks resurrection, queued consentRevision abort, and post-tx slotGen guard
{
    const { ctx, signInAs } = loadSyncRuntime();
    const { AthosAccount: acc, AthosCore: core } = ctx;
    await signInAs('u-ctrl');
    acc.writeKey('athos-firebase-sync-consent', '1');
    acc.writeKey('athos-library-v2', [{ id: 'bm-local', type: 'Σημείωση', title: 'Local Kept' }], 'bookmarks');
    core.writeDataGen(0);

    // Server has state/control indicating cloud wipe at dataGeneration: 2 while all 7 state docs are deleted
    let resurrectedWrite = false;
    acc.loadFirebaseFirestoreSdk = async () => ({
        db: {},
        fsMod: {
            doc: (_db, _u, _uid, _s, slot) => ({ slot }),
            serverTimestamp: () => 'TS',
            runTransaction: async (_db, fn) => fn({
                get: async (ref) => {
                    if (ref.slot === 'control') {
                        return { exists: () => true, data: () => ({ dataGeneration: 2, deletedAt: '2026-12-06T22:00:00Z', revision: 2 }) };
                    }
                    return { exists: () => false };
                },
                set: () => { resurrectedWrite = true; }
            })
        }
    });
    const wipeRes = await core.syncWithFirestore('auto', { uid: 'u-ctrl', epoch: acc.getEpoch() });
    assert.equal(wipeRes.ok, false);
    assert.equal(wipeRes.reason, 'cloud-wiped', 'Stale device must detect cloud-wiped and refuse resurrection');
    assert.equal(resurrectedWrite, false, 'Deleted cloud docs MUST NOT be recreated after cloud wipe');
    assert.equal(core.readDataGen(), 2, 'Local device must adopt server dataGeneration');
    assert.equal(acc.readRaw('athos-firebase-sync-consent'), '0', 'Auto-sync consent must turn off on stale device after cloud wipe');
    assert.equal(acc.readKey('athos-library-v2', []).length, 1, 'Local data must remain safely stored locally');

    // Queued sync must abort if consent/categories change while queued before executing
    acc.writeKey('athos-firebase-sync-consent', '1');
    acc.writeKey('athos-library-v2', [{ id: 'bm-q', type: 'Σημείωση', title: 'Queued' }], 'bookmarks');
    let queuedPushedSlots = [];
    let releaseBlocker;
    const blockerPromise = new Promise((r) => { releaseBlocker = r; });
    acc.loadFirebaseFirestoreSdk = async () => ({
        db: {},
        fsMod: {
            doc: (_db, _u, _uid, _s, slot) => ({ slot }),
            serverTimestamp: () => 'TS',
            runTransaction: async (_db, fn) => fn({
                get: async () => ({ exists: () => false }),
                set: (ref) => { queuedPushedSlots.push(ref.slot); }
            })
        }
    });
    const exclHold = core.runExclusiveCloudOp(() => blockerPromise);
    const queuedSync = core.syncWithFirestore('push', { uid: 'u-ctrl', epoch: acc.getEpoch() });
    // Toggle syncCategories.bookmarks OFF while push is still queued!
    const pToggle = core.readPrefs();
    pToggle.syncCategories.bookmarks = false;
    core.savePrefs(pToggle);
    releaseBlocker();
    const [, queuedRes] = await Promise.all([exclHold, queuedSync]);
    assert.equal(queuedPushedSlots.includes('bookmarks'), false, 'Disabled category toggled while queued MUST NOT be pushed');
    assert.equal(queuedRes.ok, true);

    // Post-tx slotGen guard: local edit during async tx commit must NOT be overwritten by applyCloudSnapshot!
    acc.writeKey('athos-library-v2', [{ id: 'bm-v1', type: 'Σημείωση', title: 'Before TX' }], 'bookmarks');
    const prefOn = core.readPrefs();
    prefOn.syncCategories.bookmarks = true;
    core.savePrefs(prefOn);
    core.saveRevs({ bookmarks: 1 });
    acc.loadFirebaseFirestoreSdk = async () => ({
        db: {},
        fsMod: {
            doc: (_db, _u, _uid, _s, slot) => ({ slot }),
            serverTimestamp: () => 'TS',
            runTransaction: async (_db, fn) => {
                const txOut = await fn({
                    get: async (ref) => ref.slot === 'bookmarks'
                        ? { exists: () => true, data: () => ({ revision: 3, items: [{ id: 'bm-remote', type: 'Σημείωση', title: 'Remote' }] }) }
                        : { exists: () => false },
                    set: () => {}
                });
                // Simulate user editing bookmark right as transaction commits!
                acc.writeKey('athos-library-v2', [{ id: 'bm-local-newer', type: 'Σημείωση', title: 'Edited Mid-TX' }], 'bookmarks');
                return txOut;
            }
        }
    });
    await core.syncWithFirestore('auto', { uid: 'u-ctrl', epoch: acc.getEpoch() });
    const afterBm = acc.readKey('athos-library-v2', []);
    assert.equal(afterBm.some((b) => b.id === 'bm-local-newer'), true, 'Mid-tx local edit must NOT be overwritten by applyCloudSnapshot');
    assert.equal(afterBm.some((b) => b.id === 'bm-remote'), false, 'Ahead remote merge must defer when local slotGen changed mid-tx');
    assert.equal(acc.readDirtySlots().includes('bookmarks'), true, 'Mid-tx edited slot must remain dirty for follow-up sync');
}

// 14. Post-merge cloud sanitizer, writeKey policy, cross-tab UID guard, composite bmSig, canonical feastSig, mealPlan tombstones & backup syncCategories
{
    const { ctx, signInAs } = loadSyncRuntime({ withLive: true, withWorkspace: true });
    const { AthosAccount: acc, AthosCore: core, AthosLibrary: lib, AthosBackup: backup, window: win } = ctx;
    await signInAs('u-sec14');

    // Enforce KEY_REGISTRY inside AthosAccount.writeKey
    assert.equal(acc.writeKey('athos-unknown-hack-v9', { x: 1 }, 'follows').ok, false, 'Unregistered key must be rejected');
    assert.equal(acc.writeKey('athos-reading-paths-v1', { p1: '2026-12-06' }, 'follows').ok, false, 'Mismatched dirtySlot must be rejected');
    const localOnlyWrite = acc.writeKey('athos-family-feasts-v1', [{ id: 'fam-1', mmdd: '01-01', cal: 'new', label: 'Private' }], 'follows');
    assert.equal(localOnlyWrite.ok, true);
    assert.equal(acc.readDirtySlots().includes('follows'), false, 'Local-only key MUST NOT mark cloud slot dirty');

    // Mandatory post-merge sanitizer strips legacy leaked note/localNote from remoteDoc
    const cleanFollows = core.computePureSlotMerge('follows', {
        monasteries: [],
        feasts: [{ id: 'f1', title: 'Εορτή', mmdd: '05-21', cal: 'new', note: 'LEGACY_REMOTE_LEAK' }],
        mapMarks: { visited: [], want: [] },
        churches: [{ id: 'ch-1', name: 'Ναός', localNote: 'SECRET_CHURCH_NOTE' }],
        recipes: [],
        newsRead: []
    }, { monasteries: [], feasts: [], mapMarks: { visited: [], want: [] }, churches: [], recipes: [], newsRead: [] }, {});
    assert.equal('note' in cleanFollows.feasts[0], false, 'Post-merge sanitizer must strip note from legacy remote feast');
    assert.equal('localNote' in cleanFollows.churches[0], false, 'Post-merge sanitizer must strip localNote from legacy remote church');

    // MealPlan tombstones prevent deleted days & unchecked grocery items from resurrecting
    const mergedMp = core.computePureSlotMerge('follows', {
        monasteries: [], feasts: [], mapMarks: { visited: [], want: [] }, churches: [], recipes: [], newsRead: [],
        mealPlan: {
            servings: 4,
            planStartDate: '2026-12-07',
            days: [
                { date: '2026-12-07', recipeId: 'rec-1', title: 'Φακές' },
                { date: '2026-12-08', recipeId: 'rec-2', title: 'Ρεβίθια' }
            ],
            checkedItems: ['λάδι', 'λεμόνι']
        }
    }, {
        monasteries: [], feasts: [], mapMarks: { visited: [], want: [] }, churches: [], recipes: [], newsRead: [],
        mealPlan: {
            servings: 4,
            planStartDate: '2026-12-07',
            days: [{ date: '2026-12-08', recipeId: 'rec-2', title: 'Ρεβίθια' }],
            deletedDates: ['2026-12-07'],
            checkedItems: ['λάδι'],
            uncheckedItems: ['λεμόνι']
        }
    }, { localDirtySlots: ['follows'] }).mealPlan;
    assert.deepEqual(mergedMp.days.map((d) => d.date), ['2026-12-08'], 'Deleted meal day MUST NOT resurrect from remote device');
    assert.equal(mergedMp.checkedItems.includes('λεμόνι'), false, 'Unchecked grocery item MUST NOT re-check from remote device');
    assert.equal(mergedMp.checkedItems.includes('λάδι'), true);

    // Composite bmSig tombstone isolation: removing one dated bookmark keeps sibling date
    lib.save({ id: 'saint-nicholas', type: 'Άγιος', title: 'Άγιος Νικόλαος', civilDate: '2026-12-06', calendar: 'new' });
    lib.save({ id: 'saint-nicholas', type: 'Άγιος', title: 'Άγιος Νικόλαος', civilDate: '2026-12-19', calendar: 'old' });
    const remOne = lib.remove('saint-nicholas', '2026-12-06', 'new');
    assert.equal(remOne.removed, true);
    const mergedBm = core.computePureSlotMerge('bookmarks', {
        items: [
            { id: 'saint-nicholas', type: 'Άγιος', title: 'Άγιος Νικόλαος', civilDate: '2026-12-06', calendar: 'new' },
            { id: 'saint-nicholas', type: 'Άγιος', title: 'Άγιος Νικόλαος', civilDate: '2026-12-19', calendar: 'old' }
        ]
    }, { items: lib.read() }, {
        tombs: acc.readKey('athos-ws-tombstones-v1', {}),
        localDirtySlots: ['bookmarks']
    });
    assert.equal(mergedBm.items.length, 1);
    assert.equal(mergedBm.items[0].civilDate, '2026-12-19', 'Removing one dated bookmark must NOT tombstone sibling date');

    // Canonical feastSig preserves identity across title edits
    assert.equal(
        core.feastSig({ id: 'custom-1', title: 'Αγίου Γεωργίου', mmdd: '04-23', cal: 'new' }),
        core.feastSig({ id: 'custom-1', title: 'Αγ. Γεωργίου Μεγαλομάρτυρος', mmdd: '04-23', cal: 'new' }),
        'Canonical feastSig with id must remain stable when title is edited'
    );

    // Backup preferences import must preserve local syncCategories opt-ins
    const pBefore = core.readPrefs();
    pBefore.syncCategories.profile = true;
    core.savePrefs(pBefore);
    backup.importPayload({
        schemaVersion: '1.0',
        preferences: { language: 'en', syncCategories: { profile: false, bookmarks: false } }
    }, 'u-sec14', acc.getEpoch());
    assert.equal(core.readPrefs().language, 'en');
    assert.equal(core.readPrefs().syncCategories.profile, true, 'Backup restore MUST NOT overwrite local syncCategories');

    // Cross-tab storage listener must ignore keys belonging to another UID
    let wrongTabEvents = 0;
    win.addEventListener('athos:follows-updated', () => { wrongTabEvents++; });
    win.dispatchEvent({ type: 'storage', key: 'athos-u-OTHER_USER:athos-followed-monasteries-v1', newValue: '[]' });
    assert.equal(wrongTabEvents, 0, 'Cross-tab storage events for another UID MUST be ignored');
}

// 15. Phase 1 Interoperability: Trail graph (Naismith + Dijkstra), Live Preflight Check, and Monastery Relationships coverage
{
    const trailsRaw = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'trails.json'), 'utf8'));
    const relRaw = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'relationships.json'), 'utf8'));
    const swText = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');

    // Verify trails graph consistency and sw.js precache listing
    assert.ok(swText.includes("'./data/trails.js'") && swText.includes("'./data/trails.json'"), 'trails feeds must be listed in sw.js PRECACHE_URLS');
    for (const e of trailsRaw.edges) {
        assert.ok(e.from in trailsRaw.nodes, `Missing trail node for from=${e.from}`);
        assert.ok(e.to in trailsRaw.nodes, `Missing trail node for to=${e.to}`);
        assert.ok(e.km > 0, `Trail edge ${e.from}->${e.to} must have positive distance`);
    }
    // Verify all 20 sovereign monasteries have verified edges in relationships.json
    for (let i = 1; i <= 20; i++) {
        const mid = `moni-${String(i).padStart(2, '0')}`;
        assert.ok(
            relRaw.edges.some((e) => e.targetId === mid || e.containerMonastery === mid),
            `Sovereign monastery ${mid} must have at least one relationship edge`
        );
    }

    const { ctx, signInAs } = loadSyncRuntime({ withData: true, withLive: true, withCompanion: true });
    await signInAs('u-phase1');
    const { AthosTrails: trails, AthosCompanion: comp, AthosPlan: plan, AthosAccount: acc } = ctx;

    // Multi-hop footpath Dijkstra from Dafni to Iviron (dafni -> moni-08 -> karyes -> moni-06 -> moni-03)
    const seg = trails.estimateSegment('dafni', 'moni-03', { pace: 'normal' });
    assert.equal(seg.ok, true);
    assert.equal(seg.isGraphRoute, true, 'Must resolve graph footpath route from Dafni to Iviron');
    assert.equal(seg.hasBoat, false, 'Footpath default must not take boat legs');
    assert.ok(seg.km > 10 && seg.km < 25);
    assert.ok(seg.ascentM > 300);
    assert.ok(seg.safeMin > seg.walkingMin, '25% safety buffer must exceed raw walking time');

    // Reversible edge preserves trail length while swapping ascent & descent
    const revSeg = trails.estimateSegment('moni-03', 'dafni', { pace: 'normal' });
    assert.equal(revSeg.km, seg.km);
    assert.equal(revSeg.ascentM, seg.descentM);
    assert.equal(revSeg.descentM, seg.ascentM);

    // Nearest stops around Karyes (Koutloumousiou & Skete of St Andrew are closest)
    const nearestK = trails.nearestStops('karyes', 3);
    assert.equal(nearestK.length, 3);
    assert.ok(['moni-06', 'skiti-06'].includes(nearestK[0].place.id));

    // Preflight Check detects >4-day Diamonitirio, feast overlap (Aug 28 = Julian Aug 15 Panagia Portaitissa @ Iviron), and stale offline coverage
    plan.setPlan({
        arrival: '2027-08-26',
        departure: '2027-08-31', // 5 nights -> exceeds 3-night General Diamonitirio!
        checks: [],
        placeIds: ['moni-03', 'moni-01'],
        monis: ['Ιβήρων', 'Μεγίστη Λαύρα']
    });
    acc.writeKey('athos-offline-pack-v1', { count: 40, total: 40, planMoniIds: ['moni-03'], at: 'test' });
    const pf = comp.evaluatePreflight(plan.getPlan(), { todayKey: '2027-08-01' });
    assert.ok(pf.some((c) => c.id === 'diamonitirio-duration'), 'Preflight must warn when trip exceeds 3 nights');
    assert.ok(pf.some((c) => c.id === 'hosts-pending'), 'Preflight must warn when hostel confirmation is pending');
    assert.ok(pf.some((c) => c.id === 'selected-feast-overlap'), 'Preflight must detect Aug 15 Julian Dormition feast at Iviron during Aug 26-31 civil dates');
    assert.ok(pf.some((c) => c.id === 'trail-summary'), 'Preflight must include AthosTrails distance & ascent summary');
    assert.ok(pf.some((c) => c.id === 'offline-stale'), 'Preflight must warn when moni-01 is missing from saved offline pack');

    // Verify monastery detail HTML pages use clean layout (phone, email, Google Maps pin & short history)
    const moni1Html = fs.readFileSync(path.join(ROOT, 'mones', 'moni-01', 'index.html'), 'utf8');
    assert.ok(moni1Html.includes('class="monastery-detail-clean"'), 'Monastery detail page must include .monastery-detail-clean');
    assert.ok(moni1Html.includes('google.com/maps/search/?api=1'), 'Monastery detail page must include Google Maps link');
    assert.ok(moni1Html.includes('class="monastery-history-box"'), 'Monastery detail page must include short history box');
}

// 16. Phase 2 Interoperability: Cross-domain search intents, glossary, weekly fasting auto-menu, annual .ics & field UI
{
    const { ctx, signInAs } = loadSyncRuntime({ withData: true, withLive: true, withCompanion: true, withWorkspace: true, withHub: true, withGrowth: true });
    await signInAs('u-phase2');
    const { AthosSearchEngine: se, AthosGrowth: gr, AthosWorkspace: ws, AthosPlan: plan, AthosAccount: acc } = ctx;

    // 1) Cross-domain search intents
    plan.setPlan({ arrival: '2027-08-26', departure: '2027-08-30', checks: [], placeIds: ['moni-03'], monis: ['Ιβήρων'] });
    const tripFeastRes = se.detectSearchIntents('ποια μονή πανηγυρίζει στο προσκύνημα')[0]?.items || [];
    assert.ok(tripFeastRes.some((it) => it.url.includes('moni-03')), 'Trip feast search must detect Iviron Dormition overlap');

    const study10 = se.detectSearchIntents('τι να διαβάσω σε 10 λεπτά')[0]?.items || [];
    assert.ok(!study10.some((it) => it.id && it.id.startsWith('int-study-')), 'Artificial 5/10/15-min study suggestions must be removed');

    const lentRecs = se.detectSearchIntents('συνταγές με φακές')[0]?.items || [];
    assert.ok(lentRecs.some((it) => it.id === 'int-rec-rec-7'), 'Lentils query must surface oil-free lentils recipe');

    const glossHit = se.detectSearchIntents('τι σημαίνει αρχονταρίκι')[0]?.items || [];
    assert.ok(glossHit.some((it) => it.id === 'int-gloss-arhontariki'), 'Glossary intent must explain Αρχονταρίκι');

    acc.writeKey('athos-my-map-v1', { visited: ['moni-01'], want: [] }, 'follows');
    const unvis = se.detectSearchIntents('ποιες μονές δεν έχω επισκεφθεί')[0]?.items || [];
    assert.ok(unvis.length > 0 && unvis.every((it) => it.id !== 'int-unvis-moni-01'), 'Unvisited intent must exclude already visited moni-01');

    // 2) Smart weekly fasting menu respects strict/xerophagia and fish days
    const menu = gr.suggestWeeklyFastingMenu([
        { dateKey: '2026-12-07', fastingLevel: 'xerophagia' },
        { dateKey: '2026-12-08', fastingLevel: 'fish' },
        { dateKey: '2026-12-09', fastingLevel: 'strict' },
        { dateKey: '2026-12-10', fastingLevel: 'wine-oil' }
    ], { selectedIngs: ['fakes'], excludedAllergens: [] });
    assert.equal(menu.length, 4);
    const strict1 = gr.RECIPES.find((r) => r.id === menu[0].recipeId);
    const fishDay = gr.RECIPES.find((r) => r.id === menu[1].recipeId);
    const strict2 = gr.RECIPES.find((r) => r.id === menu[2].recipeId);
    assert.ok(strict1.tags.includes('aladora') && !strict1.tags.includes('shellfish'), 'Xerophagia day must pick oil-free recipe');
    assert.ok(fishDay.tags.includes('fish'), 'Fish day must prefer fish recipe when not excluded');
    assert.ok(strict2.tags.includes('aladora') && !strict2.tags.includes('shellfish'), 'Strict day must pick oil-free recipe');
    assert.ok(menu.some((d) => d.recipeId === 'rec-7'), 'Pantry ingredient filter must prioritize lentils recipe');

    // 3) Annual Ecclesiastical ICS combines personal feasts, family feasts & followed monasteries across 2 years
    ws.addPersonalFeast({ title: 'Αγίου Γεωργίου', mmdd: '04-23', cal: 'new' });
    acc.writeKey('athos-followed-monasteries-v1', ['moni-01'], 'follows');
    const annualEntries = ws.collectAnnualEcclesiasticalEntries();
    assert.ok(annualEntries.some((e) => e.id.startsWith('mon-moni-01-')), 'Annual entries must include followed monastery feasts');
    const icsOut = ws.buildAnnualEcclesiasticalIcs(annualEntries, 2);
    assert.ok(icsOut.startsWith('BEGIN:VCALENDAR') && icsOut.includes('BEGIN:VEVENT') && icsOut.includes('Μεγίστη Λαύρα'), 'Annual .ics must emit valid events for personal + monastery feasts');

    // 4) Generated HTML hosts for Phase 2 features exist
    assert.ok(fs.readFileSync(path.join(ROOT, 'anazitisi', 'index.html'), 'utf8').includes('id="searchSmartPrompts"'), 'Search page must include #searchSmartPrompts');
    assert.ok(fs.readFileSync(path.join(ROOT, 'odigos', 'index.html'), 'utf8').includes('id="athosGlossaryBox"'), 'Pilgrim guide must include #athosGlossaryBox');
    assert.ok(fs.readFileSync(path.join(ROOT, 'proskynitari', 'index.html'), 'utf8').includes('id="wsAnnualIcsBtn"'), 'Workspace page must include #wsAnnualIcsBtn');
}

// 17. Phase 3 Interoperability: Historical Map Timeline (963-now), Thematic Pilgrimages & Companion QR/Link hosts
{
    const { ctx } = loadSyncRuntime({ withData: true, withLive: true, withCompanion: true, withLocation: true });
    const { AthosTimeline: tl, AthosCompanion: comp, ATHOS_PLACES: ap } = ctx;
    const validIds = new Set((ap?.places || []).map((p) => p.id));

    assert.ok(tl && Array.isArray(tl.ERAS) && tl.ERAS.length >= 5, 'AthosTimeline ERAS must exist');
    const earlyIds = new Set(tl.getEraPlaces('963-1100').map((p) => p.id));
    assert.ok(earlyIds.has('moni-01') && earlyIds.has('moni-02') && earlyIds.has('moni-03'), '963-1100 era must include Lavra, Vatopedi, Iviron');
    assert.equal(earlyIds.has('moni-13'), false, '963-1100 era must exclude Simonopetra (founded 1257)');
    const lateByzIds = new Set(tl.getEraPlaces('1100-1453').map((p) => p.id));
    assert.ok(lateByzIds.has('moni-13') && lateByzIds.has('moni-05'), '1100-1453 era must include Simonopetra & Dionysiou');
    assert.equal(tl.getEraPlaces('all').length, (ap?.places || []).length, 'All era must return full places catalog');

    assert.ok(Array.isArray(comp.thematicPilgrimages) && comp.thematicPilgrimages.length >= 4, 'Thematic pilgrimages must exist');
    for (const th of comp.thematicPilgrimages) {
        assert.ok(th.placeIds.length >= 3, `Theme ${th.id} must have >=3 stops`);
        for (const pid of th.placeIds) {
            assert.ok(validIds.has(pid), `Theme ${th.id} references unknown placeId ${pid}`);
        }
    }
}

// 18. Ontological ownership & complete backup: Analogion guest accessibility, Pilgrim Office/GPX/NewsRead isolation & full backup roundtrip
{
    const { ctx, signInAs } = loadSyncRuntime({ withLive: true, withWorkspace: true });
    const { AthosAccount: acc, AthosBackup: backup } = ctx;

    // Guest can persist local device accessibility prefs (athos-analogion-prefs-v1) without sign-in
    const guestAna = acc.writeKey('athos-analogion-prefs-v1', { fontSize: 'large', lineHeight: 'relaxed', lastSection: 'psaltiki' }, null);
    assert.equal(guestAna.ok, true, 'Analogion accessibility prefs must save locally for guest without forcing login');
    assert.equal(acc.readKey('athos-analogion-prefs-v1', null)?.fontSize, 'large');

    // Account-owned keys (pilgrim-office, gpx-tracks, news-read) are denied in guest mode
    assert.equal(acc.writeKey('athos-pilgrim-office-v1', { monasteryId: 'moni-01' }, null).ok, false, 'Pilgrim office must reject guest write');
    assert.equal(acc.writeKey('athos-gpx-tracks-v1', [{ id: 'g-1', name: 'Route' }], null).ok, false, 'GPX tracks must reject guest write');
    assert.equal(acc.writeKey('athos-news-read-v1', ['news-1'], 'follows').ok, false, 'News read state must reject guest write');

    // Full JSON backup recognizes & restores analogionPrefs, pilgrimOffice, gpxTracks & newsRead for signed-in user A only
    await signInAs('user-backup-A');
    assert.equal(acc.readKey('athos-analogion-prefs-v1', null), null, 'Signed-in user must not silently inherit guest analogion prefs');

    const resImp = backup.importPayload({
        schemaVersion: '3.1',
        analogionPrefs: { fontSize: 'xlarge', lineHeight: 'normal', lastSection: 'eortes' },
        pilgrimOffice: { visitType: 'repeat', port: 'ouranoupoli', monasteryId: 'moni-04', arrivalDate: '2027-05-10', nights: 3 },
        gpxTracks: [{ id: 'gpx-1', name: 'Διαδρομή Καρυές–Ιβήρων', points: 42 }],
        newsRead: ['art-101', 'art-102']
    }, 'user-backup-A', acc.getEpoch());
    assert.equal(resImp.ok, true, 'Full backup containing only newly added sections must succeed');
    assert.equal(acc.readKey('athos-analogion-prefs-v1', null)?.fontSize, 'xlarge');
    assert.equal(acc.readKey('athos-pilgrim-office-v1', null)?.monasteryId, 'moni-04');
    assert.equal(acc.readKey('athos-gpx-tracks-v1', []).length, 1);
    assert.deepEqual(acc.readKey('athos-news-read-v1', []), ['art-101', 'art-102']);
    assert.ok(acc.readDirtySlots().includes('follows'), 'Importing newsRead must mark follows slot dirty for cloud sync');

    // Switching to user B must isolate all 4 keys completely
    await signInAs('user-backup-B');
    assert.equal(acc.readKey('athos-analogion-prefs-v1', null), null, 'User B must not see User A analogion prefs');
    assert.equal(acc.readKey('athos-pilgrim-office-v1', null), null, 'User B must not see User A pilgrim office');
    assert.deepEqual(acc.readKey('athos-gpx-tracks-v1', []), [], 'User B must not see User A GPX tracks');
    assert.deepEqual(acc.readKey('athos-news-read-v1', []), [], 'User B must not see User A newsRead history');
}

// 19. Byzantine notebook isolation, email/password validation, full 4 Gospels JSONs, monastery history & static HTML parity
{
    const { ctx, signInAs } = loadSyncRuntime({ withLive: true, withWorkspace: true });
    const { AthosAccount: acc, AthosCore: syncMod } = ctx;

    // 19a. Byzantine notebook policy: account-owned, localOnly, sensitive, UID-isolated
    assert.equal(
        acc.writeKey('athos-byzantine-notebook-v1', [{ id: 'n1', title: 'Test', body: 'Private' }], null).ok,
        false,
        'Byzantine notebook must reject guest write'
    );
    await signInAs('notebook-user-A');
    const nbRes = acc.writeKey('athos-byzantine-notebook-v1', [{ id: 'n1', category: 'Προσευχή', title: 'Σημείωση Α', body: 'Κείμενο', date: '2026-12-07' }], null);
    assert.equal(nbRes.ok, true, 'Signed-in user must be able to store Byzantine notebook locally');
    assert.equal(acc.readKey('athos-byzantine-notebook-v1', []).length, 1);
    assert.equal(syncMod.KEY_REGISTRY['athos-byzantine-notebook-v1']?.localOnly, true, 'Byzantine notebook must stay localOnly');
    assert.equal(syncMod.KEY_REGISTRY['athos-byzantine-notebook-v1']?.sensitive, true, 'Byzantine notebook must be marked sensitive');

    await signInAs('notebook-user-B');
    assert.deepEqual(acc.readKey('athos-byzantine-notebook-v1', []), [], 'User B must not see User A Byzantine notebook');

    // 19b. Email/password input validation guards (reject with structured Firebase-style Error codes)
    await assert.rejects(() => acc.registerWithEmail('invalid-email', '123456'), (e) => e && e.code === 'auth/invalid-email');
    await assert.rejects(() => acc.registerWithEmail('pilgrim@example.com', '123'), (e) => e && e.code === 'auth/weak-password');
    await assert.rejects(() => acc.signInWithEmail('', ''), (e) => e && e.code === 'auth/missing-credentials');

    // 19c. Full 1904 Patriarchal Gospels JSON shards (all 4 Gospels)
    for (const [slug, expectedChapters] of [['matt', 28], ['mark', 16], ['luke', 24], ['john', 21]]) {
        const gp = path.join(ROOT, 'data', 'gospel1904', `${slug}.json`);
        assert.ok(fs.existsSync(gp), `Missing 1904 Gospel file ${slug}.json`);
        const gData = JSON.parse(fs.readFileSync(gp, 'utf8'));
        const chKeys = Object.keys(gData.chapters || {});
        assert.equal(chKeys.length, expectedChapters, `${slug}.json must contain all ${expectedChapters} chapters`);
        const v1 = gData.chapters?.['1']?.['1'];
        assert.ok(Array.isArray(v1) && v1.length >= 3 && Array.isArray(v1[0]) && v1[0].length === 3, `${slug}.json chapter 1 verse 1 must contain [word, strong, morph] tokens`);
    }

    // 19d. Monastery & skete history + 3 feasts coverage
    const histObj = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'monasteries_history.json'), 'utf8')).items || {};
    for (let i = 1; i <= 20; i++) {
        const id = `moni-${String(i).padStart(2, '0')}`;
        assert.ok(histObj[id]?.founded, `${id} must have founded date`);
        assert.ok(histObj[id]?.history?.length > 40, `${id} must have short history`);
        assert.equal(histObj[id]?.feasts?.length, 3, `${id} must list 3 feasts`);
    }
    for (let i = 1; i <= 6; i++) {
        const id = `skiti-${String(i).padStart(2, '0')}`;
        assert.ok(histObj[id]?.founded, `${id} must have founded date`);
        assert.ok(histObj[id]?.history?.length > 40, `${id} must have short history`);
        assert.equal(histObj[id]?.feasts?.length, 3, `${id} must list 3 feasts`);
    }

    // 19e. Generated static HTML verification
    const idxHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    for (const needle of [
        'id="homeSectionD"',
        'class="feasts-table"',
        'https://ec-patr.org/',
        'https://www.radiolydia.com/',
        'https://agrypnies.blogspot.com/',
        'https://www.athosfriends.org/',
        'id="homeSectionJ"',
        'id="homeSectionK"',
        'id="homeSectionTrust"',
        'data-byz-date',
        'class="yt-facade-thumb"',
        'class="footer-disclaimer"',
    ]) {
        assert.ok(idxHtml.includes(needle), `index.html missing expected marker: ${needle}`);
    }
    for (const forbidden of ['Καλημέρα', 'Καλησπέρα', 'Καληνύχτα', 'ελέξτε τις ώρες', 'ελέγξτε τις ώρες', 'Η ΚΑΘΗΜΕΡΙΝΟΤΗΤΑ ΜΟΥ', 'ΓΝΩΡΙΜΙΑ ΜΕ ΤΟΝ ΑΘΩ']) {
        assert.ok(!idxHtml.includes(forbidden), `index.html still contains removed string: ${forbidden}`);
    }

    const moniHtml = fs.readFileSync(path.join(ROOT, 'mones', 'moni-01', 'index.html'), 'utf8');
    assert.ok(moniHtml.includes('monastery-detail-clean'), 'moni-01 must render clean detail block');
    assert.ok(moniHtml.includes('google.com/maps/search/?api=1'), 'moni-01 must include Google Maps link');
    assert.ok(moniHtml.includes('footer-disclaimer'), 'moni-01 must include fellowship disclaimer footer');
    assert.ok(!moniHtml.includes('monasteryLiveDossier'), 'moni-01 must not include live dossier below history');
    assert.ok(!moniHtml.includes('footer-utility-bar'), 'moni-01 must use clean minimal footer');

    const evgHtml = fs.readFileSync(path.join(ROOT, 'evangelio', 'index.html'), 'utf8');
    for (const opt of ['book:matt', 'book:mark', 'book:luke', 'book:john', 'id="gospelChapterWrap"']) {
        assert.ok(evgHtml.includes(opt), `evangelio/index.html missing ${opt}`);
    }

    const wspHtml = fs.readFileSync(path.join(ROOT, 'proskynitari', 'index.html'), 'utf8');
    assert.ok(wspHtml.includes('id="byzantineNotebookApp"'), 'proskynitari/index.html must include #byzantineNotebookApp');

    const oraHtml = fs.readFileSync(path.join(ROOT, 'ora-athonos', 'index.html'), 'utf8');
    assert.ok(oraHtml.includes('data-byz-date'), 'ora-athonos/index.html must include data-byz-date');

    const epikHtml = fs.readFileSync(path.join(ROOT, 'epikairotita', 'index.html'), 'utf8');
    assert.ok(epikHtml.includes('Ι΄ · Ενημέρωση'), 'epikairotita/index.html must be numbered Ι΄');

    // 19f. Ensure developer-only features & verbose non-ecclesiastical technical source details are absent
    assert.ok(!fs.existsSync(path.join(ROOT, 'widgets', 'index.html')), 'Developer widgets/index.html page must not exist');
    const pigesHtml = fs.readFileSync(path.join(ROOT, 'piges', 'index.html'), 'utf8');
    const aporritoHtml = fs.readFileSync(path.join(ROOT, 'aporrito', 'index.html'), 'utf8');
    const kairosHtml = fs.readFileSync(path.join(ROOT, 'kairos', 'index.html'), 'utf8');
    for (const bad of ['data/monasteries.json', 'CC BY 4.0', 'Open-Meteo', 'Orthocal', 'OCMA', 'Crossref', 'pigesHealthBox']) {
        assert.ok(!pigesHtml.includes(bad), `piges/index.html must not expose ${bad}`);
    }
    for (const [label, htmlTxt, banList] of [
        ['ora-athonos', oraHtml, ['github.com/mourner/suncalc', 'SunCalc 1.9.0']],
        ['kairos', kairosHtml, ['Open-Meteo', 'CC BY 4.0']],
        ['evangelio', evgHtml, ['Ancient Greek WordNet', 'Perseids/Perseus']],
        ['aporrito', aporritoHtml, ['GitHub Pages', 'IndexedDB', 'Open-Meteo', 'Overpass OSM', 'fyleas4']]
    ]) {
        for (const bad of banList) {
            assert.ok(!htmlTxt.includes(bad), `${label}/index.html must not expose ${bad}`);
        }
    }

    // 19g. Videos rename/delete, Romanian flag, no planner/follows/progress tracker, hierarchical non-overlapping menu & clean attributions
    assert.ok(!fs.existsSync(path.join(ROOT, 'proskynima', 'index.html')), 'proskynima/index.html must be removed');
    assert.ok(idxHtml.includes('data-home-lang="ro"'), 'index.html must include Romanian language flag');
    assert.ok(!idxHtml.includes('Θαλάσσια Πρόγνωση (Μποφόρ)'), 'Marine heading must not say Μποφόρ');
    assert.ok(idxHtml.includes('(σήμερα)'), 'Weather/marine boxes must show (σήμερα)');
    for (const vidTitle of [
        'Νταβάς # Ι.Μ. Μεγίστης Λαύρας',
        'Κωδωνοστάσιο # Ι.Μ. Μεγίστης Λαύρας',
        'Γαλανόλευκη',
        'Ιερόν Κελλίον Αγίου Μηνά',
        'Μακαριστός πάτερ Βασίλειος Λαυριώτης',
        'Ψαλμός ρλε’',
        'Κύριε Ελέησον',
        'Ευαγγελισμός Θεοτόκου',
        'Κοίμησης Θεοτόκου'
    ]) {
        assert.ok(idxHtml.includes(vidTitle), `index.html missing renamed video: ${vidTitle}`);
    }
    for (const removedVid of ['ao_vid_03.mp4', 'ao_vid_04.mp4', 'ao_vid_05.mp4']) {
        assert.ok(!idxHtml.includes(removedVid), `index.html must not contain deleted video: ${removedVid}`);
    }
    for (const removedStr of ['Σχεδιαστής Προσκυνήματος', 'Μονές που Ακολουθώ', 'Η Προσκυνηματική μου Πορεία']) {
        assert.ok(!idxHtml.includes(removedStr), `index.html must not contain ${removedStr}`);
        assert.ok(!wspHtml.includes(removedStr), `proskynitari/index.html must not contain ${removedStr}`);
        assert.ok(!moniHtml.includes(removedStr), `moni-01/index.html must not contain ${removedStr}`);
    }
    assert.ok(!moniHtml.includes('Ιερά Επιστασία'), 'moni-01 must not display source attribution outside piges/aporrito');
    const subLinks = [...idxHtml.matchAll(/class="nav-sublist"[\s\S]*?<\/ul>/g)].flatMap((m) => [...m[0].matchAll(/href="([^"]+)"/g)].map((x) => x[1]));
    assert.ok(subLinks.length >= 28, 'Top menu must expose categorized subcategories');
    assert.equal(new Set(subLinks).size, subLinks.length, 'Menu subcategories must not repeat across categories');
    assert.ok(!idxHtml.includes("{'name':") && idxHtml.includes('class="feast-cell-label"'), 'Feasts table must format feast dict entries cleanly with mobile labels');
    for (const [subName, subHtml] of [
        ['imerologio', fs.readFileSync(path.join(ROOT, 'imerologio', 'index.html'), 'utf8')],
        ['mones', fs.readFileSync(path.join(ROOT, 'mones', 'index.html'), 'utf8')],
        ['proskynitari', wspHtml],
        ['evangelio', evgHtml],
    ]) {
        assert.ok(!subHtml.includes('contextualNextStrip') && !subHtml.includes('Σχετικά επόμενα βήματα'), `${subName} must not contain contextualNextStrip`);
    }
    const compJs = fs.readFileSync(path.join(ROOT, 'js', 'athos_companion.js'), 'utf8');
    for (const badTxt of ['Χειμερινή περίοδος', 'Μικρότερη μέρα', 'Πρωινός Στοχασμός', 'Σχετικά Επόμενα Βήματα', 'buildSeasonalCard', 'buildPilgrimageReminderCard', 'Ορθόδοξος Συνοδοιπόρος', 'Προετοιμαστείτε για τη γιορτή', 'Πότε θα τις επισκεφθείτε']) {
        assert.ok(!compJs.includes(badTxt), `athos_companion.js must not contain ${badTxt}`);
    }
    const wspJs = fs.readFileSync(path.join(ROOT, 'js', 'athos_workspace.js'), 'utf8');
    for (const badWsp of ['Η Πνευματική μου Πορεία', 'PATRISTIC_REFLECTIONS', 'readingPathReflection', 'data-daily-queue', 'Αντίστροφη Μέτρηση Προσκυνήματος']) {
        assert.ok(!wspJs.includes(badWsp), `athos_workspace.js must not contain ${badWsp}`);
    }
    assert.ok(!wspHtml.includes('data-daily-queue'), 'proskynitari/index.html must not expose 5/10/15-min queue selector');
    assert.ok(!fs.existsSync(path.join(ROOT, 'syntages', 'index.html')), 'syntages/index.html must be removed');
    assert.ok(!idxHtml.includes('syntages/index.html') && !idxHtml.includes('secHLocalBtn'), 'Section H must not contain recipes & fasting button/link');
    const secDHtml = idxHtml.slice(idxHtml.indexOf('id="homeSectionD"'), idxHtml.indexOf('id="homeSectionE"'));
    assert.ok(secDHtml.indexOf('feasts-table') < secDHtml.indexOf('tilefonikos-katalogos') && secDHtml.indexOf('tilefonikos-katalogos') < secDHtml.indexOf('topothesia/index.html'), 'Phone directory must sit directly below feasts table');
    assert.ok(!secDHtml.includes('Ψηφιακή Κιβωτός'), 'Digital Ark card must be moved out of Section D to Section XI');
    assert.ok(!secDHtml.includes('(athoszone.com)'), 'Phone directory button must hide source domain inside (πηγές) toggle');
    const secEHtml = idxHtml.slice(idxHtml.indexOf('id="homeSectionE"'), idxHtml.indexOf('id="homeSectionF"'));
    assert.ok(!secEHtml.includes('secECatNatureLink'), 'Section E must not duplicate gallery category links below photos');
    const secKHtml = idxHtml.slice(idxHtml.indexOf('id="homeSectionK"'), idxHtml.indexOf('id="homeSectionTrust"'));
    assert.ok(secKHtml.includes('Ψηφιακή Κιβωτός') && secKHtml.lastIndexOf('secK5K') > secKHtml.lastIndexOf('secDArkKicker'), 'Section XI must contain Digital Ark and place Greeting Cards last');
    assert.ok(idxHtml.includes('homeCalMainTitle') && idxHtml.indexOf('Εορτολόγιο') < idxHtml.indexOf('home-dual-layout'), 'Calendars section must have Εορτολόγιο heading above Old and New calendars');
    assert.ok(idxHtml.includes('class="choice-sources-btn"') && idxHtml.includes('(πληροφορίες)') && idxHtml.includes('(πηγές)'), 'Cards must label info toggles as (πληροφορίες) and genuine citation cards as (πηγές)');
    assert.ok(evgHtml.includes('id="sacredTextsSection"') && evgHtml.includes('Ιερά Κείμενα και Ακολουθίες') && !evgHtml.includes('onlinechapel.goarch.org'), 'Evangelio must provide offline Sacred Texts & Services without external links');
    const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'texts', 'catalog.json'), 'utf8'));
    assert.equal(catalog.nt.length, 27, 'NT catalog must include all 27 books');
    assert.ok(catalog.ot.length >= 45, 'OT catalog must include Septuagint books');
    assert.ok(catalog.psalter.count >= 150, 'Psalter catalog must include all 150 psalms');
    const akathist = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'texts', 'akathist.json'), 'utf8'));
    const oikoiCount = (akathist.staseis || []).reduce((sum, s) => sum + ((s.items || []).length), 0);
    assert.equal(oikoiCount, 24, 'Akathist hymn must include all 24 alphabetic Oikoi');
    assert.ok(!fs.readFileSync(path.join(ROOT, 'js', 'athos_live.js'), 'utf8').includes(" : ' (Π.Η.)'"), 'Byzantine date must omit (Π.Η.) suffix');

    // Video previews, [caption/json hygiene, mobile calendar & scroll-to-top button checks
    const newsJsonTxt = fs.readFileSync(path.join(ROOT, 'data', 'news.json'), 'utf8');
    const newsJsTxt = fs.readFileSync(path.join(ROOT, 'data', 'news.js'), 'utf8');
    assert.ok(!/\[\/?caption\b/i.test(newsJsonTxt) && !/\[\/?caption\b/i.test(newsJsTxt), 'news.json and news.js must not contain raw [caption shortcodes');
    const sourcesTxt = fs.readFileSync(path.join(ROOT, 'data', 'sources.json'), 'utf8');
    assert.ok(!/\bjson\b/i.test(sourcesTxt), 'sources.json must not expose raw JSON jargon');
    const vidPageHtml = fs.readFileSync(path.join(ROOT, 'odoiporiko', 'video', 'index.html'), 'utf8');
    for (const vHtml of [idxHtml, vidPageHtml]) {
        const thumbs = [...vHtml.matchAll(/<img[^>]+class="yt-facade-thumb"[^>]*>/g)].map((m) => m[0]);
        assert.ok(thumbs.length === 5, 'Expected 5 YouTube facade thumbnails');
        thumbs.forEach((tag) => assert.ok(!/loading="lazy"/i.test(tag), 'YouTube preview thumbnails must load eagerly inside horizontal strip'));
        const posters = [...vHtml.matchAll(/<video[^>]+poster="([^"]+)"/g)].map((m) => m[1]);
        assert.ok(posters.length === 6, 'All 6 local videos must declare a poster preview image');
    }
    const siteJsTxt = fs.readFileSync(path.join(ROOT, 'js', 'site.js'), 'utf8');
    assert.ok(siteJsTxt.includes('scrollTopBtn'), 'site.js must wire mobile scrollTopBtn');
    const cssTxt = fs.readFileSync(path.join(ROOT, 'css', 'style.css'), 'utf8');
    assert.ok(cssTxt.includes('body:not(.home-page) .chant-player') && cssTxt.includes('.scroll-top-btn'), 'CSS must position chant-player above mobile bottom nav and style scroll-top-btn');

    // Interactive Trails Table in Section C
    const secCHtml = idxHtml.slice(idxHtml.indexOf('id="homeSectionC"'), idxHtml.indexOf('id="homeSectionD"'));
    assert.ok(secCHtml.includes('id="trailsTableSection"') && secCHtml.includes('id="trailsToggleBtn"') && secCHtml.includes('id="trailsCollapsibleBody"'), 'Section C must embed collapsible Mount Athos Footpaths toggle & table at its end');
    const fomaTrails = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'foma_trails.json'), 'utf8'));
    assert.equal(fomaTrails.routes.length, 130, 'foma_trails.json must include all 130 Mount Athos routes');
    assert.ok(fomaTrails.routes.some((r) => r.gpxUrl && r.descUrl && r.statusTier === 'closed'), 'foma_trails.json must preserve PDF guides, GPX URLs, and closure statuses');
    assert.ok(!fs.readFileSync(path.join(ROOT, 'js', 'athos_live.js'), 'utf8').includes("relToRoot('proskynima/index.html')"), 'Rendezvous share URL must not point to removed proskynima route');
    assert.ok(!fs.readFileSync(path.join(ROOT, 'js', 'athos_growth.js'), 'utf8').includes('(/syntages/)'), 'Growth helper must not point visitors to removed syntages route');
    assert.ok(!idxHtml.includes('id="mobileSplash"'), 'Homepage must not inject duplicate mobileSplash overlay after OS/PWA launch splash');
    const topoHtml = fs.readFileSync(path.join(ROOT, 'topothesia', 'index.html'), 'utf8');
    for (const pgHtml of [idxHtml, topoHtml]) {
        assert.ok(!/\b(OSM|OpenStreetMap|Overpass API|iCalendar|iCal|Naismith|IndexedDB)\b/.test(pgHtml), 'User-facing pages must avoid internal technical/vendor jargon');
    }
    const hubJsTxt = fs.readFileSync(path.join(ROOT, 'js', 'athos_hub.js'), 'utf8');
    assert.ok(hubJsTxt.includes("host.classList.contains('hub-grid')"), 'initHomeNewsPreview must reuse #homeNewsPreview .hub-grid without nesting grids');
    assert.ok(!fs.existsSync(path.join(ROOT, 'odigos', 'erotiseis', 'index.html')), 'FAQ page odigos/erotiseis/index.html must be removed');
    assert.ok(!idxHtml.includes('erotiseis') && !/Συχνές Ερωτήσεις|FAQ/i.test(idxHtml), 'Menu and homepage must remove FAQ links completely');
    assert.ok(idxHtml.includes('href="index.html#homeSectionA"') && idxHtml.includes('href="index.html#homeSectionB"') && idxHtml.includes('href="index.html#homeSectionC"'), 'Menu Fellowship, Athos & Pilgrim Guide items must target homepage new sections');
    const odigosHtml = fs.readFileSync(path.join(ROOT, 'odigos', 'index.html'), 'utf8');
    assert.ok(odigosHtml.includes('Για την πραγματοποίηση ενός προσκυνήματος') && !odigosHtml.includes('Τηλέφωνα &amp; Email Μονών') && !odigosHtml.includes('erotiseis'), 'odigos/index.html must replace old intro & bottom buttons with new guide text');
    const agOrHtml = fs.readFileSync(path.join(ROOT, 'agion-oros', 'index.html'), 'utf8');
    assert.ok(agOrHtml.includes('άρθρο 105') && !agOrHtml.includes('335,6 km²'), 'agion-oros/index.html must display the new institutional text instead of old summary');
    assert.ok(
        topoHtml.includes('id="athosLeafletMap"')
        && topoHtml.includes('Πληροφορίες &amp; Ιστορικά Στοιχεία Περιοχής')
        && !topoHtml.includes('id="compassPanelCard"')
        && !topoHtml.includes('id="mapCompassHud"')
        && !topoHtml.includes('id="locRegionSelect"')
        && !topoHtml.includes('id="churchSearchBtn"')
        && !topoHtml.includes('id="opportunityFinder"')
        && !topoHtml.includes('id="geoGuide"'),
        'topothesia/index.html must keep only the interactive map and local historical info'
    );
    const navMatch = idxHtml.match(/<ul class="nav-links" id="navLinks">([\s\S]*?)<\/ul>\s*<div class="nav-controls">/);
    assert.ok(navMatch, 'Top navigation links block must exist');
    const navHtml = navMatch[1];
    assert.ok(
        navHtml.includes('>Ημερολόγιο <')
        && navHtml.includes('>Ιερά Αναγνώσματα <')
        && !navHtml.includes('>Ευαγγέλιο <')
        && navHtml.includes('href="index.html#today-athos">Εορτολόγιο</a>')
        && navHtml.includes('href="imerologio/nisteies/index.html">Νηστειολόγιο</a>')
        && navHtml.includes('href="synaxari/index.html">Συναξαριστής</a>')
        && navHtml.includes('href="evangelio/index.html?cat=nt#sacredTextsSection">Καινή Διαθήκη</a>')
        && navHtml.includes('href="evangelio/index.html?cat=ot#sacredTextsSection">Παλαιά Διαθήκη</a>')
        && navHtml.includes('href="evangelio/index.html?cat=psalter#sacredTextsSection">Ψαλτήρι</a>')
        && navHtml.includes('href="evangelio/index.html?cat=akathist#sacredTextsSection">Χαιρετισμοί της Θεοτόκου</a>')
        && navHtml.includes('href="ora-athonos/index.html">Βυζαντινή Ώρα &amp; Προσομοιωτής')
        && navHtml.includes('href="kairos/index.html">Καιρός &amp; Θάλασσα Άθωνα')
        && !navHtml.includes('Ημερολόγιο &amp; Ευαγγέλιο')
        && !navHtml.includes('Διπλό Ημερολόγιο')
        && !navHtml.includes('Βυζαντινή / Κοσμική Ώρα')
        && !navHtml.includes('Πρόγνωση Καιρού &amp; Θαλάσσια Πρόγνωση')
        && !navHtml.includes('analogio/')
        && !navHtml.includes('akolouthies/')
        && !navHtml.includes('ymnologia/')
        && !navHtml.includes('vivliothiki/')
        && !navHtml.includes('anazitisi/')
        && !navHtml.includes('Ψηφιακό Αναλόγιο')
        && !navHtml.includes('Ακολουθίες Σήμερα')
        && !navHtml.includes('Βυζαντινή Υμνολογία')
        && !navHtml.includes('Ψηφιακή Βιβλιοθήκη')
        && !navHtml.includes('Ενιαία Αναζήτηση'),
        'Top menu must separate Ημερολόγιο (3) and Ιερά Αναγνώσματα (4) categories cleanly'
    );
    assert.ok(idxHtml.includes('id="navSearchInput"') && fs.existsSync(path.join(ROOT, 'anazitisi', 'index.html')), 'Top search bar and search results page must remain intact');
    assert.ok(!fs.existsSync(path.join(ROOT, 'analogio', 'index.html')), 'analogio/index.html must be deleted');
    assert.ok(!fs.existsSync(path.join(ROOT, 'akolouthies', 'index.html')), 'akolouthies/index.html must be deleted');
    assert.ok(!fs.existsSync(path.join(ROOT, 'vivliothiki', 'index.html')), 'vivliothiki/index.html must be deleted');
    const epHtml = fs.readFileSync(path.join(ROOT, 'epikoinonia', 'index.html'), 'utf8');
    assert.ok(!epHtml.includes('Κατάλογος Ιερών Μονών'), 'epikoinonia/index.html must not contain Κατάλογος Ιερών Μονών button');
    const agnHtml = fs.readFileSync(path.join(ROOT, 'anagnostirio', 'index.html'), 'utf8');
    assert.ok(!agnHtml.includes('readingPathsBox') && !agnHtml.includes('Εκκλησιαστικές Διαδρομές Μελέτης'), 'anagnostirio/index.html must remove Εκκλησιαστικές Διαδρομές Μελέτης');
    assert.ok(!fs.readFileSync(path.join(ROOT, 'js', 'athos_account.js'), 'utf8').includes('Η μελέτη μου'), 'Profile dropdown must omit Η μελέτη μου');
    assert.ok(!fs.readFileSync(path.join(ROOT, 'js', 'athos_workspace.js'), 'utf8').includes('homeStudyCard'), 'Workspace must omit homeStudyCard');
    const nistHtml = fs.readFileSync(path.join(ROOT, 'imerologio', 'nisteies', 'index.html'), 'utf8');
    assert.ok(
        nistHtml.includes('id="oldDayCard"')
        && nistHtml.includes('id="newDayCard"')
        && !nistHtml.includes('class="breadcrumb"')
        && !nistHtml.includes('class="page-intro"')
        && !nistHtml.includes('id="sharedDateBar"')
        && !nistHtml.includes('fast-legend')
        && !nistHtml.includes('fast-legend-item')
        && !nistHtml.includes('fastingRecipesBox')
        && !nistHtml.includes('Προτεινόμενες Αγιορείτικες Συνταγές')
        && !nistHtml.includes('dynamicFastingPeriods')
        && !nistHtml.includes('Κύριες Περίοδοι Νηστείας'),
        'imerologio/nisteies/index.html must start directly at oldDayCard without breadcrumb, intro, sharedDateBar, fast-legend, recipes, or fasting periods'
    );
    assert.ok(!fs.readFileSync(path.join(ROOT, 'js', 'athos_growth.js'), 'utf8').includes('fastingRecipesBox'), 'athos_growth.js must remove fastingRecipesBox bridge');
    const synHtml = fs.readFileSync(path.join(ROOT, 'synaxari', 'index.html'), 'utf8');
    assert.ok(
        !synHtml.includes('Πνευματικός Άτλαντας')
        && !synHtml.includes('id="atlasEntities"')
        && !synHtml.includes('Διπλό Ημερολόγιο'),
        'synaxari/index.html must omit Πνευματικός Άτλαντας and obsolete Διπλό Ημερολόγιο note'
    );
}

console.log('ALL REGRESSION CHECKS PASSED');
