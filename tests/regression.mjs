import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve('.');

function createStorage() {
    const map = new Map();
    return {
        getItem: (k) => (map.has(k) ? map.get(k) : null),
        setItem: (k, v) => { map.set(k, String(v)); },
        removeItem: (k) => { map.delete(k); },
        clear: () => { map.clear(); },
        _dump: () => Object.fromEntries(map.entries())
    };
}

function loadSyncRuntime() {
    const ls = createStorage();
    const ss = createStorage();
    const listeners = new Map();
    const docEl = { classList: { toggle: () => {} }, dataset: {}, style: {} };
    const ctx = {
        console, setTimeout, clearTimeout, setInterval, clearInterval, Promise, JSON, Math, Date, Array, Object, Set, Map, RegExp, URL, Number, Boolean, String, Error,
        CustomEvent: class CustomEvent { constructor(type, init = {}) { this.type = type; this.detail = init.detail; } },
        navigator: { onLine: true },
        localStorage: ls,
        sessionStorage: ss,
        document: {
            readyState: 'complete',
            documentElement: docEl,
            body: { dataset: { siteRoot: './' } },
            getElementById: () => null,
            querySelector: () => null,
            querySelectorAll: () => [],
            addEventListener: (t, fn) => {
                if (!listeners.has(t)) listeners.set(t, []);
                listeners.get(t).push(fn);
            }
        },
        window: null
    };
    ctx.window = ctx;
    ctx.self = ctx;
    ctx.addEventListener = ctx.document.addEventListener;
    ctx.dispatchEvent = (ev) => {
        (listeners.get(ev.type) || []).forEach((fn) => fn(ev));
        return true;
    };
    vm.createContext(ctx);
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', 'athos_account.js'), 'utf8'), ctx);
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', 'athos_core_sync.js'), 'utf8'), ctx);
    return { ctx, ls, ss };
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

console.log('ALL REGRESSION CHECKS PASSED');
