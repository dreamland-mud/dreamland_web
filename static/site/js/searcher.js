/* Client-side item searcher. Reimplements dreamland_web searcher.js/app.js
   filters over the bundled data/db_*.json dumps — no backend needed.
   Item names, zones and "found on" come from the game's own dump. The dump
   carries `name`/`nameEn`/`nameUa` (same for area/where) once the trilingual
   searcher.cpp is live; older dumps only have the bare Russian key, so every
   read goes through dl() and falls back to it. */
(function () {
    var T = function () {
        var l = document.documentElement.getAttribute('data-lang');
        return l === 'uk' || l === 'ru' ? l : 'en';
    };
    function tr(o) { return o[T()]; }
    /* Pick the viewer-language variant of a dump field, falling back to the
       bare (Russian) key. Lets the same code run against old and new dumps.
       Russian IS the bare key. */
    function dl(item, key) {
        var suffix = { uk: 'Ua', en: 'En', ru: '' }[T()];
        var v = item[key + suffix];
        if (v == null || v === '') v = item[key];
        return v == null ? '' : v;
    }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>]/g, function (c) {
        return c === '&' ? '&amp;' : c === '<' ? '&lt;' : '&gt;'; }); }
    var S = window.DLItemSearch;
    var num = S.num, nz = S.nz, sign = S.sign;

    var UI = {
        lvlRange:{ en: 'Level range', uk: 'Діапазон рівнів', ru: 'Диапазон уровней' },
        name:    { en: 'Name',      uk: 'Назва',     ru: 'Название' },
        slot:    { en: 'Worn on',   uk: 'Куди',      ru: 'Куда' },
        wtype:   { en: 'Weapon type', uk: 'Тип зброї', ru: 'Тип оружия' },
        itype:   { en: 'Item type', uk: 'Тип',       ru: 'Тип' },
        reqstat: { en: 'Gives a bonus', uk: 'Дає бонус', ru: 'Дает бонус' },
        search:  { en: 'Search',    uk: 'Шукати',    ru: 'Искать' },
        reset:   { en: 'Reset',     uk: 'Скинути',   ru: 'Сбросить' },
        found:   { en: 'found',     uk: 'знайдено',  ru: 'найдено' },
        showing: { en: 'showing first', uk: 'показано перші', ru: 'показаны первые' },
        none:    { en: 'Nothing matches. Loosen the filters a little.', uk: 'Нічого не знайшлося. Послаб фільтри.',
                   ru: 'Ничего не нашлось. Ослабь фильтры.' },
        loading: { en: 'Searching the vaults…', uk: 'Шукаю в сховищах…', ru: 'Ищу в хранилищах…' },
        anylvl:  { en: 'any',       uk: 'будь-який', ru: 'любой' },
        limited: { en: 'limited quantity', uk: 'обмежена кількість', ru: 'ограниченное количество' },
        alignf:  { en: 'Usable by', uk: 'Кому доступна', ru: 'Кому доступна' },
        showLimited: { en: 'Show limited', uk: 'Показувати обмежені', ru: 'Показывать ограниченные' },
        sortedBy:{ en: 'Sorted by', uk: 'Відсортовано за', ru: 'Отсортировано по' },
        sortAsc: { en: 'ascending', uk: 'за зростанням', ru: 'по возрастанию' },
        sortDesc:{ en: 'descending', uk: 'за спаданням', ru: 'по убыванию' },
        spellHint: { en: 'Type a spell name, e.g. "heal", or an item name.',
                     uk: 'Впиши назву закляття, напр. "лікування", або назву речі.',
                     ru: 'Впиши название заклинания, напр. "лечение", или название вещи.' }
    };
    // shared column headers
    var C = {
        name: { en: 'Name', uk: 'Назва', ru: 'Название' }, lvl: { en: 'Lvl', uk: 'Рів', ru: 'Ур' },
        kind: { en: 'Kind', uk: 'Тип', ru: 'Тип' }, slot: { en: 'Slot', uk: 'Куди', ru: 'Куда' },
        bonus:{ en: 'Bonuses', uk: 'Бонуси', ru: 'Бонусы' }, align:{ en: 'Align', uk: 'Натура', ru: 'Натура' },
        zone: { en: 'Zone', uk: 'Зона', ru: 'Зона' }, where:{ en: 'Found on', uk: 'Де', ru: 'Где' },
        wtype:{ en: 'Type', uk: 'Тип', ru: 'Тип' }, hits:{ en: 'Strikes with', uk: 'Бʼє', ru: 'Бьет' },
        dice: { en: 'Damage', uk: 'Урон', ru: 'Урон' }, effects:{ en: 'Effects', uk: 'Ефекти', ru: 'Эффекты' },
        slvl: { en: 'Spell lv', uk: 'Ур.закл', ru: 'Ур.закл' }, chg:{ en: 'Charges', uk: 'Заряди', ru: 'Заряды' },
        spells:{ en: 'Spells', uk: 'Закляття', ru: 'Заклинания' }, aff:{ en: 'Affects', uk: 'Аффекти', ru: 'Аффекты' },
        tricks:{ en: 'Tricks', uk: 'Прийоми', ru: 'Приемы' }
    };
    var STATS = S.STATS;
    function bonusCell(item) {
        var out = [];
        STATS.forEach(function (s) {
            var v = S.statText(item, s);
            if (v !== null) out.push('<span class="ds-datachip ds-datachip--parch"><b>' + esc(v) + '</b>' + tr(s) + '</span>');
        });
        return out.length ? out.join('') : '<span class="i-dim">—</span>';
    }
    var ALIGN = S.ALIGN;
    var nameHit = S.nameHit;
    function alignCell(a) {
        if (!a || a === '-') return '<span class="i-dim">—</span>';
        var letters = String(a).match(/[GNE]/g);
        if (!letters) return '<span class="i-dim">—</span>';
        return letters.map(function (L) {
            var d = ALIGN[L];
            return '<span class="ds-datachip ds-datachip--parch alignchip alignchip--' + L + '">' +
                '<svg class="alignicon align-' + L + '" viewBox="0 0 24 24" role="img" aria-label="' +
                esc(tr(d)) + '"><title>' + esc(tr(d)) + '</title><use href="#' + d.icon + '"/></svg></span>';
        }).join('');
    }
    var isLimited = S.isLimited;
    function nameCell(item) {
        if (!isLimited(item))
            return '<span class="i-name">' + esc(dl(item, 'name')) + '</span>';
        return '<span class="i-name i-name--limit">' + esc(dl(item, 'name')) + '</span>' +
            ' <svg class="i-limit" viewBox="0 0 24 24" role="img" aria-label="' + esc(tr(UI.limited)) +
            '"><title>' + esc(tr(UI.limited)) + '</title><use href="#al-limit"/></svg>';
    }

    /* "Where does this drop" is a question about a place, so the zone should be
       a door to it. The item dumps name a zone; the maps page is keyed by area
       FILE; maps-index.json holds both, so it is the bridge.
       Apostrophes differ between the two dumps -- the item dump writes ASCII '
       in Мах'н-Тор where the map index writes the modifier letter ʼ -- so both
       sides are stripped of them before matching, or 80 items lose their link
       for a character nobody can see. */
    var ZONEFILE = {};
    function zoneKey(s) {
        return String(s == null ? '' : s).replace(/[ʼ’'`]/g, '').toLowerCase();
    }
    function zoneCell(it) {
        var label = dl(it, 'area');
        var f = ZONEFILE[zoneKey(it.area)] || ZONEFILE[zoneKey(label)];
        if (!f) return '<td class="i-dim">' + esc(label) + '</td>';
        return '<td class="i-dim"><a class="i-zone" href="maps.html#' + esc(f) + '">' +
               esc(label) + '</a></td>';
    }

    var SLOTS = S.SLOTS, WCLASS = S.WCLASS, ITYPE = S.ITYPE, KIND = S.KIND,
        WSPECIAL = S.WSPECIAL, PETFLAG = S.PETFLAG;
    // a space-separated flag string -> labels in the page language
    function flags(str, map) { return S.flagLabels(str, map, T()); }
    /* One chip per flag, never one long nowrap span: a single span of joined
       flags cannot break, and forced the pets table 1625px wide at any viewport. */
    function flagChips(list) {
        if (!list.length) return '<span class="i-dim">—</span>';
        return list.map(function (t) { return '<span class="ds-datachip ds-datachip--parch">' + esc(t) + '</span>'; }).join('');
    }
    function kindOf(v) { return KIND[v] ? tr(KIND[v]) : (v || ''); }
    function itypeOf(v) { return ITYPE[v] ? tr(ITYPE[v]) : (v || ''); }

    /* Sortable columns. key(item) gives a number (numeric columns) or a
       string; null/'' means "nothing here" and always sinks to the bottom,
       whichever way the column is sorted. Numeric columns open descending:
       the usual question is "what is the best I can wear on this slot". */
    function col(label, key, numeric) { return { label: label, key: key, num: !!numeric }; }
    // one number for "how much does it give": every bonus added up, saves
    // flipped, since a negative save is the good kind
    function bonusSum(it) {
        var sum = 0, any = false;
        STATS.forEach(function (s) {
            var v = nz(it[s.k]);
            if (v === null) return;
            any = true;
            sum += s.k === 'saves' ? -v : v;
        });
        return any ? sum : null;
    }
    // the alignment letters in good-neutral-evil order; unrestricted sinks
    function alignKey(it) {
        var m = String(it.align || '').match(/[GNE]/g);
        return m ? m.map(function (L) { return 'GNE'.indexOf(L); }).join('') : null;
    }
    function flagCount(list) { return list.length ? list.length : null; }
    var K = {
        name:  function (it) { return dl(it, 'name'); },
        level: function (it) { return num(it.level); },
        zone:  function (it) { return dl(it, 'area'); },
        where: function (it) { return dl(it, 'where'); },
        bonus: bonusSum,
        align: alignKey
    };

    // the weapon's type, or its class for a weapon without one and for an older dump
    function weaponKind(it) {
        return S.weaponType(it, T()) || (WCLASS[it.wclass] ? tr(WCLASS[it.wclass]) : (it.wclass || ''));
    }

    var STATFILT = S.STATFILT;
    var STATBYKEY = {};
    STATFILT.forEach(function (s) { STATBYKEY[s.k] = s; });

    /* A ticked bonus chip adds a column of that one stat right before Bonuses,
       so the table can rank by it. One column object per tab and stat, kept,
       so the sort state follows it while other columns come and go. Saves
       flip like in bonusSum: descending puts the best item on top. */
    function statCol(t, k) {
        t._statCols = t._statCols || {};
        if (!t._statCols[k]) {
            var s = STATBYKEY[k];
            var c = col({ en: s.en, uk: s.uk, ru: s.ru }, function (it) {
                var v = S.statValue(it, k);
                return v === null ? null : (k === 'saves' ? -v : v);
            }, true);
            c.stat = s;
            t._statCols[k] = c;
        }
        return t._statCols[k];
    }
    function setStatCols(t, keys) {
        var cur = sort ? t.columns[sort.col] : null;
        var at = -1;
        t.base.forEach(function (c, i) { if (c.key === K.bonus) at = i; });
        t.extra = at < 0 ? [] : keys.map(function (k) { return statCol(t, k); });
        t.columns = at < 0 ? t.base.slice() : t.base.slice(0, at).concat(t.extra, t.base.slice(at));
        var idx = cur ? t.columns.indexOf(cur) : -1;
        sort = idx >= 0 ? { col: idx, dir: sort.dir } : null;
    }
    // the stat column cells, shown the way the Bonuses chips show them
    function statCells(t, it) {
        return (t.extra || []).map(function (c) {
            var v = S.statText(it, { k: c.stat.field });
            return '<td class="i-lvl">' + (v === null ? '<span class="i-dim">—</span>' : esc(v)) + '</td>';
        }).join('');
    }

    // ---------- Tab specs ----------
    var TABS = [
        {
            key: 'armor', file: 'data/db_armor.json', gem: 'ruby',
            label: { en: 'Armor & gear', uk: 'Броня і речі', ru: 'Броня и вещи' },
            controls: ['level', 'name', 'slots', 'stats', 'align', 'limited'],
            statKeys: ['str','int','wis','dex','con','cha','hr','dr','hp','mana','saves'],
            columns: [col(C.name, K.name), col(C.lvl, K.level, true),
                col(C.kind, function (it) { return kindOf(it.itemtype); }),
                col(C.bonus, K.bonus, true), col(C.align, K.align),
                col(C.zone, K.zone), col(C.where, K.where)],
            filter: S.FILTERS.armor,
            row: function (it) {
                return '<td>' + nameCell(it) + '</td><td class="i-lvl">' + it.level + '</td>' +
                    '<td class="i-dim">' + esc(kindOf(it.itemtype)) + '</td>' +
                    statCells(this, it) + '<td class="i-bonus">' + bonusCell(it) + '</td>' +
                    '<td class="i-align">' + alignCell(it.align) + '</td>' +
                    zoneCell(it) + '<td class="i-dim">' + esc(dl(it, 'where')) + '</td>';
            }
        },
        {
            key: 'weapon', file: 'data/db_weapon.json', gem: 'sapphire',
            label: { en: 'Weapons', uk: 'Зброя', ru: 'Оружие' },
            controls: ['level', 'name', 'wclass', 'stats', 'align', 'limited'],
            statKeys: ['str','int','wis','dex','con','hr','dr','hp','mana','saves'],
            columns: [col(C.name, K.name), col(C.lvl, K.level, true),
                col(C.wtype, weaponKind),
                col(C.hits, function (it) { return S.hitsText(it, T()); }),
                // average damage when the dump has it, else the dice product
                col(C.dice, function (it) {
                    var a = parseFloat(it.ave);
                    if (!isNaN(a)) return a;
                    var d1 = num(it.d1), d2 = num(it.d2);
                    return d1 && d2 ? d1 * (d2 + 1) / 2 : null;
                }, true),
                col(C.effects, function (it) { return flagCount(flags(it.special, WSPECIAL)); }, true),
                col(C.bonus, K.bonus, true), col(C.align, K.align),
                col(C.zone, K.zone), col(C.where, K.where)],
            filter: S.FILTERS.weapon,
            row: function (it) {
                var d1 = num(it.d1), d2 = num(it.d2);
                var dice = (d1 && d2) ? (d1 + 'd' + d2 + (it.ave && it.ave !== '-' ? ' <span class="i-dim">(~' + esc(it.ave) + ')</span>' : ''))
                    : '<span class="i-dim">—</span>';
                var eff = flagChips(flags(it.special, WSPECIAL));
                var hits = S.hitsText(it, T());
                return '<td>' + nameCell(it) + '</td><td class="i-lvl">' + it.level + '</td>' +
                    '<td class="i-dim">' + esc(weaponKind(it)) + '</td>' +
                    '<td class="i-bonus">' + (hits ? esc(hits) : '<span class="i-dim">—</span>') + '</td>' +
                    '<td class="i-bonus">' + dice + '</td><td class="i-bonus">' + eff + '</td>' +
                    statCells(this, it) + '<td class="i-bonus">' + bonusCell(it) + '</td>' +
                    '<td class="i-align">' + alignCell(it.align) + '</td>' +
                    zoneCell(it) + '<td class="i-dim">' + esc(dl(it, 'where')) + '</td>';
            }
        },
        {
            key: 'magic', file: 'data/db_magic.json', gem: 'amethyst',
            label: { en: 'Magic', uk: 'Магія', ru: 'Магия' },
            controls: ['level', 'itype', 'spellsearch', 'limited'],
            columns: [col(C.name, K.name), col(C.lvl, K.level, true),
                col(C.kind, function (it) { return itypeOf(it.itemtype); }),
                col(C.slvl, function (it) { return nz(it.spellLevel); }, true),
                col(C.chg, function (it) { return num(it.charges); }, true),
                col(C.spells, function (it) { return S.spellsFor(it, T()); }),
                col(C.zone, K.zone), col(C.where, K.where)],
            filter: S.FILTERS.magic,
            row: function (it) {
                var spells = S.spellsFor(it, T());
                return '<td>' + nameCell(it) + '</td><td class="i-lvl">' + it.level + '</td>' +
                    '<td class="i-dim">' + esc(itypeOf(it.itemtype)) + '</td>' +
                    '<td class="i-lvl">' + (num(it.spellLevel) || '<span class="i-dim">—</span>') + '</td>' +
                    '<td class="i-lvl">' + (num(it.charges) !== null ? it.charges : '<span class="i-dim">—</span>') + '</td>' +
                    '<td class="i-bonus">' + (spells ? esc(spells) : '<span class="i-dim">—</span>') + '</td>' +
                    zoneCell(it) + '<td class="i-dim">' + esc(dl(it, 'where')) + '</td>';
            }
        },
        {
            key: 'pet', file: 'data/db_pets.json', gem: 'emerald',
            label: { en: 'Pets', uk: 'Улюбленці', ru: 'Питомцы' },
            controls: ['level', 'name'],
            columns: [col(C.name, K.name), col(C.lvl, K.level, true),
                col(C.aff, function (it) { return flagCount(flags(it.aff, PETFLAG)); }, true),
                col(C.tricks, function (it) {
                    return flagCount(flags(it.off, PETFLAG).concat(flags(it.act, PETFLAG)));
                }, true),
                col(C.zone, K.zone)],
            filter: S.FILTERS.pet,
            row: function (it) {
                var tricks = flags(it.off, PETFLAG).concat(flags(it.act, PETFLAG));
                return '<td>' + nameCell(it) + '</td><td class="i-lvl">' +
                    (it.level < 0 ? '<span class="i-dim">' + tr(UI.anylvl) + '</span>' : it.level) + '</td>' +
                    '<td class="i-bonus">' + flagChips(flags(it.aff, PETFLAG)) + '</td>' +
                    '<td class="i-bonus">' + flagChips(tricks) + '</td>' +
                    zoneCell(it);
            }
        }
    ];

    // the tab's own columns; stat columns are spliced into t.columns on top
    TABS.forEach(function (t) { t.base = t.columns.slice(); });

    var CAP = 800;
    var MAXLEVEL = 100;      // the game's ceiling; nothing in the dumps is above it
    var cache = {};          // file → data array
    var active = TABS[0];
    var currentSearch = '';
    var sort = null;         // { col: index into active.columns, dir: 'ascending'|'descending' }
    var tabbar = document.getElementById('tabbar');
    var panel = document.getElementById('panel');

    // ---------- build tab bar ----------
    TABS.forEach(function (t) {
        var b = document.createElement('button');
        b.className = 'tab'; b.setAttribute('role', 'tab');
        b.setAttribute('aria-selected', t === active ? 'true' : 'false');
        b.innerHTML = '<span class="tgem tgem--' + t.gem + '"></span>' +
            '<span lang="en">' + t.label.en + '</span><span lang="uk">' + t.label.uk + '</span><span lang="ru">' + t.label.ru + '</span>';
        b.addEventListener('click', function () { selectTab(t); });
        t._btn = b; tabbar.appendChild(b);
    });

    function selectTab(t) {
        active = t; currentSearch = ''; sort = null;
        TABS.forEach(function (x) { x._btn.setAttribute('aria-selected', x === t ? 'true' : 'false'); });
        renderControls(t);
        load(t).then(function () { runSearch(); });
    }

    // ---------- controls ----------
    // one label over both bounds; the pair reads as a single range control
    function ctrl_level() {
        return '<div class="field"><label lang="en">' + UI.lvlRange.en + '</label><label lang="uk">' + UI.lvlRange.uk + '</label><label lang="ru">' + UI.lvlRange.ru + '</label>' +
            '<div class="lvlrange">' +
                '<input class="ds-input" type="number" id="f_lo" min="0" max="' + MAXLEVEL + '" placeholder="0" aria-label="from"/>' +
                '<input class="ds-input" type="number" id="f_hi" min="0" max="' + MAXLEVEL + '" placeholder="' + MAXLEVEL + '" aria-label="to"/>' +
            '</div></div>';
    }
    function ctrl_name(hintKey) {
        var lbl = hintKey === 'spellsearch' ? UI.search : UI.name;
        return '<div class="field field--name"><label lang="en">' + lbl.en + '</label><label lang="uk">' + lbl.uk + '</label><label lang="ru">' + lbl.ru + '</label>' +
            '<input class="ds-input" type="text" id="f_name" autocomplete="off" placeholder=""/></div>';
    }
    function ctrl_select(id, map, labelObj) {
        var opts = '<option value="">— ' + '</option>';
        Object.keys(map).forEach(function (k) {
            opts += '<option value="' + k + '">' + esc(tr(map[k])) + ' (' + k + ')</option>';
        });
        return '<div class="field"><label lang="en">' + labelObj.en + '</label><label lang="uk">' + labelObj.uk + '</label><label lang="ru">' + labelObj.ru + '</label>' +
            '<select class="ds-select" id="' + id + '">' + opts + '</select></div>';
    }
    function ctrl_chips(id, map, labelObj) {
        var chips = '';
        Object.keys(map).forEach(function (k) {
            chips += '<label class="chip"><input type="checkbox" value="' + k + '"/>' +
                '<span lang="en">' + map[k].en + '</span><span lang="uk">' + map[k].uk + '</span><span lang="ru">' + map[k].ru + '</span></label>';
        });
        return '<div style="flex-basis:100%"><div class="chips-label"><span lang="en">' + labelObj.en + '</span><span lang="uk">' + labelObj.uk + '</span><span lang="ru">' + labelObj.ru + '</span></div>' +
            '<div class="chips" id="' + id + '">' + chips + '</div></div>';
    }
    /* Alignment chips carry the same three icons the column does. The dump only
       fills `align` when the item IS restricted, so an unrestricted item (the
       majority — 1342 of 1620 armor pieces) carries no letters and matches no
       chip: the filter selects by what the column actually shows. */
    function ctrl_align() {
        var chips = '';
        ['G', 'N', 'E'].forEach(function (k) {
            var d = ALIGN[k];
            chips += '<label class="chip chip--icon"><input type="checkbox" value="' + k + '"/>' +
                '<svg class="alignicon align-' + k + '" viewBox="0 0 24 24" aria-hidden="true"><use href="#' +
                d.icon + '"/></svg>' +
                '<span lang="en">' + d.en + '</span><span lang="uk">' + d.uk + '</span><span lang="ru">' + d.ru + '</span></label>';
        });
        return '<div class="ctrlgroup"><div class="chips-label"><span lang="en">' + UI.alignf.en +
            '</span><span lang="uk">' + UI.alignf.uk + '</span><span lang="ru">' + UI.alignf.ru + '</span></div>' +
            '<div class="chips" id="c_align">' + chips + '</div></div>';
    }
    /* Limited items are IN by default -- this chip is a way to take them out
       (they are the ones you probably cannot get), not a way to seek them.
       The blank label is a spacer: it puts this lone chip on the same line as
       the labelled groups beside it, and drops out when it stands alone. */
    function ctrl_limited() {
        return '<div class="ctrlgroup ctrlgroup--limit">' +
            '<div class="chips-label" aria-hidden="true">&nbsp;</div>' +
            '<div class="chips">' +
            '<label class="chip chip--icon chip--limit on" id="c_limited">' +
            '<input type="checkbox" value="1" checked/>' +
            '<svg class="i-limit" viewBox="0 0 24 24" aria-hidden="true"><use href="#al-limit"/></svg>' +
            '<span lang="en">' + UI.showLimited.en + '</span><span lang="uk">' + UI.showLimited.uk + '</span><span lang="ru">' + UI.showLimited.ru + '</span>' +
            '</label></div></div>';
    }

    function ctrl_statfilt() {
        var chips = '';
        STATFILT.forEach(function (s) {
            chips += '<label class="chip"><input type="checkbox" value="' + s.k + '"/>' +
                '<span lang="en">' + s.en + '</span><span lang="uk">' + s.uk + '</span><span lang="ru">' + s.ru + '</span></label>';
        });
        return '<div class="ctrlgroup ctrlgroup--wide"><div class="chips-label"><span lang="en">' + UI.reqstat.en + '</span><span lang="uk">' + UI.reqstat.uk + '</span><span lang="ru">' + UI.reqstat.ru + '</span></div>' +
            '<div class="chips" id="c_stats">' + chips + '</div></div>';
    }

    function renderControls(t) {
        var top = '', rows = '';
        if (t.controls.indexOf('level') >= 0) top += ctrl_level();
        if (t.controls.indexOf('itype') >= 0) top += ctrl_select('f_itype', ITYPE, UI.itype);
        if (t.controls.indexOf('name') >= 0) top += ctrl_name('name');
        if (t.controls.indexOf('spellsearch') >= 0) top += ctrl_name('spellsearch');
        if (t.controls.indexOf('slots') >= 0) rows += ctrl_chips('c_slots', SLOTS, UI.slot);
        if (t.controls.indexOf('wclass') >= 0) rows += ctrl_chips('c_wclass', WCLASS, UI.wtype);
        /* Bonuses, who may use it and the limited toggle are all "what the item
           is like" rather than "what kind of item" -- they read as one band and
           share a single row instead of eating three. */
        var groups = '';
        if (t.controls.indexOf('stats') >= 0) groups += ctrl_statfilt();
        if (t.controls.indexOf('align') >= 0) groups += ctrl_align();
        if (t.controls.indexOf('limited') >= 0) groups += ctrl_limited();
        if (groups) rows += '<div class="row row--groups">' + groups + '</div>';

        var hint = t.controls.indexOf('spellsearch') >= 0 ?
            '<p class="legend"><span lang="en">' + UI.spellHint.en + '</span><span lang="uk">' + UI.spellHint.uk + '</span><span lang="ru">' + UI.spellHint.ru + '</span></p>' : '';

        panel.innerHTML =
            '<div class="filters windowlet">' +
                '<div class="row">' + top +
                    '<div class="field"><label>&nbsp;</label><button class="btn btn--gold" id="btnSearch">' +
                        '<span lang="en">' + UI.search.en + '</span><span lang="uk">' + UI.search.uk + '</span><span lang="ru">' + UI.search.ru + '</span></button></div>' +
                    '<div class="field"><label>&nbsp;</label><button class="btn btn--ghost" id="btnReset">' +
                        '<span lang="en">' + UI.reset.en + '</span><span lang="uk">' + UI.reset.uk + '</span><span lang="ru">' + UI.reset.ru + '</span></button></div>' +
                '</div>' + rows + hint +
            '</div>' +
            '<div class="result-meta" id="meta"></div>' +
            '<p class="sr-only" id="sortnote" aria-live="polite"></p>' +
            '<div class="tablewrap"><table class="results"><thead><tr id="headrow"></tr></thead>' +
            '<tbody id="rows"></tbody></table></div>';
        // the panel is fresh, so no chip is ticked and no stat column stays
        setStatCols(t, []);
        renderHead(t);

        // wire chips (toggle .on class) + live search
        panel.querySelectorAll('.chip input').forEach(function (cb) {
            cb.addEventListener('change', function () {
                cb.closest('.chip').classList.toggle('on', cb.checked);
                if (cb.closest('#c_stats')) statChipChanged(t, cb);
                runSearch();
            });
        });
        var nameInput = document.getElementById('f_name');
        if (nameInput) nameInput.addEventListener('input', debounce(runSearch, 180));
        ['f_lo', 'f_hi', 'f_itype'].forEach(function (id) {
            var el = document.getElementById(id); if (el) el.addEventListener('change', runSearch);
        });
        document.getElementById('btnSearch').addEventListener('click', runSearch);
        document.getElementById('btnReset').addEventListener('click', function () { selectTab(t); });
    }

    function renderHead(t) {
        var row = document.getElementById('headrow');
        row.innerHTML = t.columns.map(function (c, i) {
            var l = c.label;
            return '<th scope="col" aria-sort="none"><button type="button" class="sortbtn" data-col="' + i + '">' +
                '<span lang="en">' + l.en + '</span><span lang="uk">' + l.uk + '</span><span lang="ru">' + l.ru + '</span>' +
                '<span class="sortarrow" aria-hidden="true"></span></button></th>';
        }).join('');
        row.querySelectorAll('.sortbtn').forEach(function (b) {
            b.addEventListener('click', function () { sortBy(parseInt(b.getAttribute('data-col'), 10)); });
        });
        paintSort(false);
    }

    /* A newly ticked stat takes over the sort, best first, and says so aloud:
       the order changed without a header click. */
    function statChipChanged(t, cb) {
        setStatCols(t, checked('c_stats'));
        renderHead(t);
        if (!cb.checked) return;
        sort = { col: t.columns.indexOf(statCol(t, cb.value)), dir: 'descending' };
        if (sort.col < 0) { sort = null; return; }
        paintSort(true);
    }

    function checked(id) {
        var el = document.getElementById(id); if (!el) return [];
        return Array.prototype.slice.call(el.querySelectorAll('input:checked')).map(function (i) { return i.value; });
    }
    function collect() {
        var loEl = document.getElementById('f_lo'), hiEl = document.getElementById('f_hi');
        var nameEl = document.getElementById('f_name'), itEl = document.getElementById('f_itype');
        var limEl = document.querySelector('#c_limited input');
        currentSearch = nameEl ? nameEl.value.trim() : '';
        return {
            lo: loEl && loEl.value !== '' ? parseInt(loEl.value, 10) : -1,
            hi: hiEl && hiEl.value !== '' ? parseInt(hiEl.value, 10) : MAXLEVEL,
            name: currentSearch.toLowerCase(),
            itype: itEl ? itEl.value : '',
            slots: checked('c_slots'),
            wclass: checked('c_wclass'),
            stats: checked('c_stats'),
            align: checked('c_align'),
            // no chip on this tab means no opinion, not "hide everything"
            limited: limEl ? limEl.checked : true
        };
    }

    /* Filters every tab shares, kept out of the per-tab predicates so a tab
       cannot quietly forget one. An item with no alignment letters is
       unrestricted and matches no chip -- see ctrl_align. */
    var passesCommon = S.passesCommon;
    function matches(it, f) { return passesCommon(it, f) && active.filter(it, f); }

    function runSearch() {
        var data = cache[active.file] || [];
        var f = collect();
        var all = [];
        for (var i = 0; i < data.length; i++) if (matches(data[i], f)) all.push(data[i]);
        var total = all.length;
        // sort the whole match list before the cap, so "top N" is the real top N
        var out = sorted(all).slice(0, CAP);

        var meta = document.getElementById('meta');
        if (total === 0) {
            meta.innerHTML = '';
            document.getElementById('rows').innerHTML =
                '<tr><td colspan="' + active.columns.length + '" class="empty">' +
                '<span lang="en">' + UI.none.en + '</span><span lang="uk">' + UI.none.uk + '</span><span lang="ru">' + UI.none.ru + '</span></td></tr>';
            return;
        }
        var capped = total > CAP;
        meta.innerHTML = '<b>' + total + '</b> ' +
            '<span lang="en">' + UI.found.en + (capped ? ' · ' + UI.showing.en + ' ' + CAP : '') + '</span>' +
            '<span lang="uk">' + UI.found.uk + (capped ? ' · ' + UI.showing.uk + ' ' + CAP : '') + '</span>' +
            '<span lang="ru">' + UI.found.ru + (capped ? ' · ' + UI.showing.ru + ' ' + CAP : '') + '</span>';
        var html = '';
        for (var r = 0; r < out.length; r++) html += '<tr>' + active.row(out[r]) + '</tr>';
        document.getElementById('rows').innerHTML = html;
    }

    /* Missing values sink in both directions; ties keep dump order. */
    function sorted(list) {
        if (!sort) return list;
        var c = active.columns[sort.col];
        var mul = sort.dir === 'descending' ? -1 : 1;
        var lang = T();
        var rows = list.map(function (it, i) {
            var k = c.key(it);
            if (k === '' || (c.num && (k === null || isNaN(k)))) k = null;
            return { it: it, k: k, i: i };
        });
        rows.sort(function (a, b) {
            if (a.k === null || b.k === null) {
                if (a.k === b.k) return a.i - b.i;
                return a.k === null ? 1 : -1;
            }
            var d = c.num ? a.k - b.k : String(a.k).localeCompare(String(b.k), lang, { sensitivity: 'base', numeric: true });
            return d ? d * mul : a.i - b.i;
        });
        return rows.map(function (r) { return r.it; });
    }

    function sortBy(i) {
        var c = active.columns[i];
        if (sort && sort.col === i)
            sort.dir = sort.dir === 'ascending' ? 'descending' : 'ascending';
        else
            sort = { col: i, dir: c.num ? 'descending' : 'ascending' };
        paintSort(true);
        runSearch();
    }

    /* aria-sort on the header carries the state; the arrow is for sighted
       readers, and the live note says it aloud, since a changed aria-sort is
       not announced while focus stays on the button. */
    function paintSort(announce) {
        panel.querySelectorAll('.results thead th').forEach(function (th, i) {
            var dir = sort && sort.col === i ? sort.dir : 'none';
            th.setAttribute('aria-sort', dir);
            th.querySelector('.sortarrow').textContent =
                dir === 'ascending' ? '\u25B2' : dir === 'descending' ? '\u25BC' : '\u21C5';
        });
        var note = document.getElementById('sortnote');
        if (!note || !announce || !sort) return;
        var c = active.columns[sort.col];
        note.textContent = tr(UI.sortedBy) + ' ' + tr(c.label) + ', ' +
            tr(sort.dir === 'ascending' ? UI.sortAsc : UI.sortDesc);
    }

    function load(t) {
        if (cache[t.file]) return Promise.resolve(cache[t.file]);
        document.getElementById('rows').innerHTML =
            '<tr><td colspan="' + t.columns.length + '" class="empty">' +
            '<span lang="en">' + UI.loading.en + '</span><span lang="uk">' + UI.loading.uk + '</span><span lang="ru">' + UI.loading.ru + '</span></td></tr>';
        return fetch(t.file).then(function (r) { return r.json(); }).then(function (d) {
            cache[t.file] = d; return d;
        });
    }

    function debounce(fn, ms) { var to; return function () { clearTimeout(to); to = setTimeout(fn, ms); }; }

    // re-apply language to freshly injected nodes when the toggle flips
    /* Chrome (labels, headers, chips) is dual-DOM and CSS-switched, but the data
       cells are rendered once with the active language baked in — so a language
       flip has to re-run the search. */
    document.querySelectorAll('[data-setlang]').forEach(function (b) {
        b.addEventListener('click', function () { renderControls(active); runSearch(); });
    });

    // boot
    selectTab(TABS[0]);

    /* The zone index is small and only decorates the table, so it loads beside
       the dumps rather than gating them: rows drawn before it lands are redrawn
       once it does. */
    fetch('data/maps-index.json')
        .then(function (r) { return r.json(); })
        .then(function (list) {
            list.forEach(function (z) {
                [z.name, z.nameEn, z.nameUa].forEach(function (n) {
                    var k = zoneKey(n);
                    if (k && !ZONEFILE[k]) ZONEFILE[k] = z.file;
                });
            });
            if (cache[active.file]) runSearch();
        })
        .catch(function () {});
})();
