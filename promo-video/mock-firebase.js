(function () {
    'use strict';

    // Clear any leftover app cache so demo data is always fresh
    try {
        Object.keys(localStorage).forEach(function (k) {
            if (k.indexOf('kavovy_denik_') === 0) {
                localStorage.removeItem(k);
            }
        });
    } catch (_) {}

    const NOW = Date.now();
    const DAY = 86400000;
    const HOUR = 3600000;

    function fmtCzDateTime(ts) {
        const d = new Date(ts);
        return d.toLocaleDateString('cs-CZ') + ', ' + d.toLocaleTimeString('cs-CZ', { hour: '2-digit', minute: '2-digit' });
    }

    function fmtIsoDate(ts) {
        return new Date(ts).toISOString().slice(0, 10);
    }

    const DEMO_USER = {
        uid: 'demo-jakub',
        displayName: 'Jakub',
        email: 'jakub@kavovydenik.cz',
        emailVerified: true,
        updateProfile: function () { return Promise.resolve(); },
        updateEmail: function () { return Promise.resolve(); },
        updatePassword: function () { return Promise.resolve(); },
        sendEmailVerification: function () { return Promise.resolve(); },
        delete: function () { return Promise.resolve(); }
    };

    const COFFEE_1_ID = 1700001001;
    const COFFEE_2_ID = 1700001002;
    const COFFEE_3_ID = 1700001003;

    const dbStore = {
        '.info': {
            connected: true
        },
        userProfiles: {
            'demo-jakub': { username: 'Jakub' },
            'demo-tereza': { username: 'Tereza K.' },
            'demo-martin': { username: 'Martin Barista' },
            'demo-klara': { username: 'Klára N.' }
        },
        roasters: {
            r_1: {
                id: 1,
                name: "Father's Coffee Roastery",
                location: 'Ostrava',
                ratings: { 'demo-jakub': 5, 'demo-tereza': 5, 'demo-martin': 5 }
            },
            r_7: {
                id: 7,
                name: 'Dos Mundos',
                location: 'Praha',
                ratings: { 'demo-jakub': 5, 'demo-tereza': 4, 'demo-klara': 5 }
            },
            r_6: {
                id: 6,
                name: 'COFFEESPOT',
                location: 'Babice',
                ratings: { 'demo-jakub': 4, 'demo-martin': 5 }
            },
            r_2: {
                id: 2,
                name: 'Cafe Eternity',
                location: 'Havířov',
                ratings: { 'demo-tereza': 4, 'demo-klara': 5 }
            },
            r_3: {
                id: 3,
                name: 'Laura Coffee',
                location: 'Ostrava / Havířov',
                ratings: { 'demo-martin': 4 }
            },
            r_4: {
                id: 4,
                name: 'Kikafe',
                location: 'Ostrava',
                ratings: { 'demo-jakub': 5 }
            }
        },
        users: {
            'demo-jakub': {
                coffees: [
                    {
                        id: COFFEE_1_ID,
                        name: 'Etiopie Worka Sakaro',
                        roaster: "Father's Coffee Roastery",
                        weightGrams: 250,
                        remainingGrams: 165,
                        roastDate: fmtIsoDate(NOW - 12 * DAY),
                        price: 340,
                        finished: false,
                        bitter: 3,
                        acid: 8,
                        sweet: 9,
                        body: 5,
                        notes: 'Jasmín, bílá broskev, bergamot'
                    },
                    {
                        id: COFFEE_2_ID,
                        name: 'Kolumbie El Paraíso',
                        roaster: 'Dos Mundos',
                        weightGrams: 250,
                        remainingGrams: 90,
                        roastDate: fmtIsoDate(NOW - 18 * DAY),
                        price: 360,
                        finished: false,
                        bitter: 4,
                        acid: 7,
                        sweet: 8,
                        body: 7,
                        notes: 'Červené jablko, karamel, mléčná čokoláda'
                    },
                    {
                        id: COFFEE_3_ID,
                        name: 'Brazílie Fazenda IP',
                        roaster: 'COFFEESPOT',
                        weightGrams: 250,
                        remainingGrams: 210,
                        roastDate: fmtIsoDate(NOW - 9 * DAY),
                        price: 290,
                        finished: false,
                        bitter: 5,
                        acid: 3,
                        sweet: 8,
                        body: 8,
                        notes: 'Pražené lískové ořechy, nugát, kakao'
                    }
                ],
                brews: [
                    {
                        id: 1700002001,
                        timestamp: NOW - 3 * HOUR,
                        date: fmtCzDateTime(NOW - 3 * HOUR),
                        coffeeId: COFFEE_1_ID,
                        coffeeName: 'Etiopie Worka Sakaro',
                        roasterName: "Father's Coffee Roastery",
                        method: 'Hario V60',
                        doseIn: 15,
                        ratio: 16.6,
                        actualOut: 249,
                        time: '03:25.4',
                        grind: '22 kliků Comandante',
                        waterTemp: 94,
                        bitter: 3,
                        acid: 8,
                        sweet: 8,
                        body: 6,
                        satisfaction: 94,
                        visibility: 'public',
                        notes: 'Čistý sladký filtr, krásně šťavnatý závěr.'
                    },
                    {
                        id: 1700002002,
                        timestamp: NOW - 1 * DAY - 2 * HOUR,
                        date: fmtCzDateTime(NOW - 1 * DAY - 2 * HOUR),
                        coffeeId: COFFEE_2_ID,
                        coffeeName: 'Kolumbie El Paraíso',
                        roasterName: 'Dos Mundos',
                        method: 'AeroPress (Inverzní)',
                        doseIn: 18,
                        ratio: 10.5,
                        actualOut: 189,
                        time: '02:28.0',
                        grind: '18 kliků',
                        waterTemp: 90,
                        bitter: 4,
                        acid: 6,
                        sweet: 8,
                        body: 7,
                        satisfaction: 89,
                        visibility: 'friends',
                        notes: 'Plné sladké tělo s chutí pečeného jablka.'
                    },
                    {
                        id: 1700002003,
                        timestamp: NOW - 2 * DAY - 5 * HOUR,
                        date: fmtCzDateTime(NOW - 2 * DAY - 5 * HOUR),
                        coffeeId: COFFEE_3_ID,
                        coffeeName: 'Brazílie Fazenda IP',
                        roasterName: 'COFFEESPOT',
                        method: 'Espresso',
                        doseIn: 18,
                        ratio: 2.0,
                        actualOut: 36,
                        time: '00:29.2',
                        grind: 'jemné (7.5)',
                        waterTemp: 93,
                        bitter: 5,
                        acid: 4,
                        sweet: 8,
                        body: 8,
                        satisfaction: 91,
                        visibility: 'private',
                        notes: 'Hustá crema, tóny lískového oříšku.'
                    },
                    {
                        id: 1700002004,
                        timestamp: NOW - 4 * DAY,
                        date: fmtCzDateTime(NOW - 4 * DAY),
                        coffeeId: COFFEE_1_ID,
                        coffeeName: 'Etiopie Worka Sakaro',
                        roasterName: "Father's Coffee Roastery",
                        method: 'Hario V60',
                        doseIn: 15,
                        ratio: 16.6,
                        actualOut: 250,
                        time: '03:32.1',
                        grind: '23 kliků',
                        waterTemp: 94,
                        bitter: 3,
                        acid: 8,
                        sweet: 7,
                        body: 5,
                        satisfaction: 86,
                        visibility: 'private',
                        notes: 'Příště zkusit o klik jemnější mletí.'
                    },
                    {
                        id: 1700002005,
                        timestamp: NOW - 5 * DAY - 3 * HOUR,
                        date: fmtCzDateTime(NOW - 5 * DAY - 3 * HOUR),
                        coffeeId: COFFEE_2_ID,
                        coffeeName: 'Kolumbie El Paraíso',
                        roasterName: 'Dos Mundos',
                        method: 'Hario V60',
                        doseIn: 16,
                        ratio: 16.0,
                        actualOut: 256,
                        time: '03:18.6',
                        grind: '21 kliků',
                        waterTemp: 93,
                        bitter: 4,
                        acid: 7,
                        sweet: 8,
                        body: 6,
                        satisfaction: 88,
                        visibility: 'public',
                        notes: 'Vyvážený odpolední filtr.'
                    }
                ],
                consumed: [
                    {
                        id: 1700003001,
                        timestamp: NOW - 6 * HOUR,
                        date: fmtCzDateTime(NOW - 6 * HOUR),
                        type: 'Flat White',
                        location: 'EMA Espresso Bar, Praha',
                        lat: 50.0882,
                        lon: 14.4325,
                        price: 85,
                        bitter: 4,
                        acid: 6,
                        sweet: 8,
                        body: 7,
                        satisfaction: 95,
                        visibility: 'public',
                        notes: 'Skvělá mikropěna a sladký espresso základ.'
                    },
                    {
                        id: 1700003002,
                        timestamp: NOW - 2 * DAY,
                        date: fmtCzDateTime(NOW - 2 * DAY),
                        type: 'Batch Brew',
                        location: 'Dos Mundos Café, Letná',
                        lat: 50.1008,
                        lon: 14.4264,
                        price: 75,
                        bitter: 3,
                        acid: 8,
                        sweet: 8,
                        body: 5,
                        satisfaction: 92,
                        visibility: 'public',
                        notes: 'Šťavnatá promytá Keňa na filtru.'
                    },
                    {
                        id: 1700003003,
                        timestamp: NOW - 3 * DAY - 4 * HOUR,
                        date: fmtCzDateTime(NOW - 3 * DAY - 4 * HOUR),
                        type: 'V60 / Filtr',
                        location: 'Mazelab Coffee, Dejvice',
                        lat: 50.1003,
                        lon: 14.3958,
                        price: 95,
                        bitter: 2,
                        acid: 9,
                        sweet: 8,
                        body: 5,
                        satisfaction: 90,
                        visibility: 'friends',
                        notes: 'Výrazné citrusové tóny a čistý šálek.'
                    },
                    {
                        id: 1700003004,
                        timestamp: NOW - 5 * DAY,
                        date: fmtCzDateTime(NOW - 5 * DAY),
                        type: 'Espresso',
                        location: 'Kafe Francin, Holešovice',
                        lat: 50.0998,
                        lon: 14.4320,
                        price: 68,
                        bitter: 5,
                        acid: 6,
                        sweet: 7,
                        body: 8,
                        satisfaction: 87,
                        visibility: 'private',
                        notes: 'Klasické vyvážené espresso po obědě.'
                    }
                ],
                following: ['demo-tereza', 'demo-martin'],
                customMethods: []
            }
        },
        community_brews: {
            post_cb_1: {
                id: 1700004001,
                timestamp: NOW - 2 * HOUR,
                date: fmtCzDateTime(NOW - 2 * HOUR),
                authorUid: 'demo-tereza',
                authorName: 'Tereza K.',
                coffeeName: 'Etiopie Guji Uraga',
                roasterName: "Father's Coffee Roastery",
                method: 'Hario V60',
                doseIn: 15,
                ratio: 16.5,
                actualOut: 248,
                time: '03:15.2',
                grind: '22 kliků',
                waterTemp: 94,
                bitter: 3,
                acid: 8,
                sweet: 9,
                body: 5,
                satisfaction: 94,
                visibility: 'public',
                notes: 'Krásná květinová vůně, sladké tóny broskve a čaje.'
            },
            post_cb_2: {
                id: 1700004002,
                timestamp: NOW - 8 * HOUR,
                date: fmtCzDateTime(NOW - 8 * HOUR),
                authorUid: 'demo-martin',
                authorName: 'Martin Barista',
                coffeeName: 'Kolumbie Pink Bourbon',
                roasterName: 'Dos Mundos',
                method: 'AeroPress (Inverzní)',
                doseIn: 18,
                ratio: 11.0,
                actualOut: 198,
                time: '02:25.0',
                grind: '19 kliků',
                waterTemp: 91,
                bitter: 4,
                acid: 7,
                sweet: 8,
                body: 7,
                satisfaction: 91,
                visibility: 'public',
                notes: 'Osvěžující grep a třtinový cukr, recept uložen!'
            },
            post_cb_3: {
                id: 1700004003,
                timestamp: NOW - 20 * HOUR,
                date: fmtCzDateTime(NOW - 20 * HOUR),
                authorUid: 'demo-klara',
                authorName: 'Klára N.',
                coffeeName: 'Guatemala Huehuetenango',
                roasterName: 'COFFEESPOT',
                method: 'Espresso',
                doseIn: 18,
                ratio: 2.1,
                actualOut: 38,
                time: '00:28.5',
                grind: 'jemné',
                waterTemp: 93,
                bitter: 5,
                acid: 5,
                sweet: 8,
                body: 8,
                satisfaction: 89,
                visibility: 'public',
                notes: 'Sametová textura a sladká čokoláda.'
            }
        },
        community_consumed: {
            post_cc_1: {
                id: 1700005001,
                timestamp: NOW - 5 * HOUR,
                date: fmtCzDateTime(NOW - 5 * HOUR),
                authorUid: 'demo-jakub',
                authorName: 'Jakub',
                type: 'Flat White',
                location: 'EMA Espresso Bar, Praha',
                lat: 50.0882,
                lon: 14.4325,
                price: 85,
                bitter: 4,
                acid: 6,
                sweet: 8,
                body: 7,
                satisfaction: 95,
                visibility: 'public',
                notes: 'Ranní zastávka před prací, perfektní mikropěna.'
            }
        },
        community_likes: {
            post_cb_1: { 'demo-jakub': true, 'demo-martin': true, 'demo-klara': true },
            post_cb_2: { 'demo-jakub': true, 'demo-tereza': true },
            post_cc_1: { 'demo-tereza': true, 'demo-martin': true }
        },
        community_comments: {
            post_cb_1: {
                c1: {
                    authorUid: 'demo-martin',
                    authorName: 'Martin Barista',
                    text: 'Tuhle Etiopii jsem měl minulý týden, při 94 °C je úplně top!',
                    timestamp: NOW - 90 * 60000,
                    date: fmtCzDateTime(NOW - 90 * 60000)
                }
            }
        }
    };

    const listeners = [];

    function getByPath(path) {
        if (!path || path === '/') return dbStore;
        const parts = path.split('/').filter(Boolean);
        let cur = dbStore;
        for (let i = 0; i < parts.length; i++) {
            if (cur == null || typeof cur !== 'object') return null;
            cur = cur[parts[i]];
        }
        return cur === undefined ? null : cur;
    }

    function setByPath(path, value) {
        const parts = path.split('/').filter(Boolean);
        if (!parts.length) return;
        let cur = dbStore;
        for (let i = 0; i < parts.length - 1; i++) {
            if (!cur[parts[i]] || typeof cur[parts[i]] !== 'object') {
                cur[parts[i]] = {};
            }
            cur = cur[parts[i]];
        }
        if (value === null || value === undefined) {
            delete cur[parts[parts.length - 1]];
        } else {
            cur[parts[parts.length - 1]] = JSON.parse(JSON.stringify(value));
        }
    }

    function makeSnapshot(val) {
        return {
            val: function () {
                return val === undefined ? null : JSON.parse(JSON.stringify(val));
            },
            exists: function () {
                return val !== null && val !== undefined;
            }
        };
    }

    function notifyPath(path) {
        listeners.forEach(function (entry) {
            if (entry.path === path || path.indexOf(entry.path + '/') === 0 || entry.path.indexOf(path + '/') === 0) {
                try {
                    entry.cb(makeSnapshot(getByPath(entry.path)));
                } catch (_) {}
            }
        });
    }

    let pushCounter = 1;

    function makeRef(path) {
        const cleanPath = String(path || '').replace(/^\/+|\/+$/g, '');
        return {
            key: cleanPath.split('/').pop() || null,
            on: function (eventType, cb) {
                if (eventType !== 'value' || typeof cb !== 'function') return cb;
                listeners.push({ path: cleanPath, cb: cb });
                Promise.resolve().then(function () {
                    cb(makeSnapshot(getByPath(cleanPath)));
                });
                return cb;
            },
            off: function (eventType, cb) {
                for (let i = listeners.length - 1; i >= 0; i--) {
                    if (listeners[i].path === cleanPath && (!cb || listeners[i].cb === cb)) {
                        listeners.splice(i, 1);
                    }
                }
            },
            once: function () {
                return Promise.resolve(makeSnapshot(getByPath(cleanPath)));
            },
            set: function (value) {
                setByPath(cleanPath, value);
                notifyPath(cleanPath);
                return Promise.resolve();
            },
            remove: function () {
                setByPath(cleanPath, null);
                notifyPath(cleanPath);
                return Promise.resolve();
            },
            push: function (value) {
                const newKey = 'demo_push_' + (pushCounter++);
                const childPath = cleanPath ? (cleanPath + '/' + newKey) : newKey;
                if (value !== undefined) {
                    setByPath(childPath, value);
                    notifyPath(childPath);
                }
                const childRef = makeRef(childPath);
                childRef.key = newKey;
                return childRef;
            }
        };
    }

    window.firebase = {
        apps: [],
        initializeApp: function () {
            const app = { name: '[DEFAULT]' };
            window.firebase.apps = [app];
            return app;
        },
        auth: function () {
            return {
                currentUser: DEMO_USER,
                onAuthStateChanged: function (cb) {
                    Promise.resolve().then(function () {
                        cb(DEMO_USER);
                    });
                    return function () {};
                },
                signInWithEmailAndPassword: function () { return Promise.resolve({ user: DEMO_USER }); },
                createUserWithEmailAndPassword: function () { return Promise.resolve({ user: DEMO_USER }); },
                sendPasswordResetEmail: function () { return Promise.resolve(); },
                signOut: function () { return Promise.resolve(); }
            };
        },
        database: function () {
            return {
                ref: function (path) {
                    return makeRef(path);
                }
            };
        }
    };
})();
