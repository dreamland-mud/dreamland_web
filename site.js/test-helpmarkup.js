#!/usr/bin/env node
/* Renderer test for static/site/js/helpmarkup.js.
 *
 *   node site.js/test-helpmarkup.js        # exits non-zero on any failure
 *
 * The renderer is the one piece of the site that reinterprets game markup, and
 * it had no test: every change to it was verified by opening a page and
 * squinting. It needs a DOM (it parses the article with innerHTML rather than
 * splitting strings, because 21% of the colour spans straddle a newline), so
 * rather than pull in jsdom for one file it runs on site.js/minidom.js -- enough
 * for the handful of tags the game actually emits.
 *
 * Fixtures are written in the markup the help dump carries -- {W -> fgbw,
 * {x -> fgdx, {c -> fgbc, {Y -> fgby -- copied from real articles in
 * static/data/help-body-ru.json.
 */

// ---- a DOM with just enough in it (shared with build-help-pages.js) -------
const doc = require('./minidom.js').install('en');
const DLMarkup = require('../static/site/js/helpmarkup.js');
const setLang = l => { doc.lang = l; };

// ---- fixtures ------------------------------------------------------------
const C = (cls, s) => "<c c='" + cls + "'>" + s + '</c>';
const bullet = (label, rest) =>
    C('fgdx', '\n  ') + C('fgbw', '*') + C('fgdx', ' ') + C('fgbc', label) + C('fgdx', ': ') + rest;

// A zone article as areahelp.cpp composes it: heading, metadata bullets, prose.
const ZONE =
    C('fgbc', 'Plains of the North') +
    bullet('Levels', C('fgby', '1-20')) +
    bullet('Danger', C('fgdx', 'easy opponents')) +
    bullet('Author', C('fgdy', 'Copper')) +
    bullet('How to get there', '<hs>3n2e</hs>' + C('fgdd', ' (from the Market Square)')) +
    bullet('Map', C('fgdx', '[map=plains.are]')) +
    C('fgdx', '\n\nA vast plain stretches north, ') +
    "<hh id='42'>" + C('fgdx', 'cold') + '</hh>' + C('fgdx', ' and empty.\n');

// A skill article: same bullets, plus the %FMT% call shape and a paragraph.
const SKILL =
    C('fgbw', "Skill 'bash'.") +
    bullet('Delay', C('fgbw', '6') + C('fgdx', ' seconds')) +
    C('fgdx', '\n\nFormat: bash victim\n\nYou throw your weight at them.\n');

const cases = [];
function check(name, cond) { cases.push([name, !!cond]); }

let out = DLMarkup.render(ZONE, { hrefBase: 'help.html' });
check('metadata bullets collapse into one list', (out.match(/<ul class="hlist">/g) || []).length === 1);
check('one <li> per bullet', (out.match(/<li>/g) || []).length === 5);
check('no literal [map=] marker survives', out.indexOf('[map=') === -1);
check('map bullet links to the zone map page', /href="maps\.html#plains"/.test(out));
check('map label in English', out.indexOf('open the map') > -1);
check('prose after the list is a paragraph', /<p><span class="c-fgdx">A vast plain/.test(out));
check('help cross-reference still links', /href="help\.html#h42" data-hid="42"/.test(out));
check('speedwalk still renders as a token', /<code class="hwalk">3n2e<\/code>/.test(out));

setLang('uk');
out = DLMarkup.render(ZONE, { hrefBase: 'help.html' });
check('map label follows the page language', out.indexOf('відкрити мапу') > -1);
setLang('en');

out = DLMarkup.render(SKILL, { hrefBase: 'help.html' });
check('skill bullet is a list too', /<ul class="hlist"><li>/.test(out));
check('call shape keeps its own block', /<p class="hfmt">/.test(out));

// A class skill list as ClassSkillHelp dumps it: header, then one
// "Level N: ..." row per level, a single newline between rows.
const row = (word, lvl, ids) => C('fgdx', '\n' + word + ' ') + C('fgbc', String(lvl)) + C('fgdx', ': ') +
    ids.map(id => "<hh id='" + id + "'>" + C('fgdx', 'skill' + id) + '</hh>').join(C('fgdx', ', '));
const CLASS_SKILLS = (word) =>
    "Skills and spells of class " + C('fgbc', 'warrior') + C('fgdx', ':  \n') +
    row(word, 1, [862, 681]) + row(word, 2, [676]) + row(word, 10, [615]) + C('fgdx', '\n');

for (const word of ['Level', 'Уровень', 'Рівень']) {
    out = DLMarkup.render(CLASS_SKILLS(word), { hrefBase: 'help.html' });
    check(word + ': each level row is its own block', (out.match(/<p class="hrow">/g) || []).length === 3);
    check(word + ': header is not glued to the first row', /^<p>Skills and spells/.test(out) &&
        out.indexOf('</p>\n<p class="hrow">') > -1);
    check(word + ': links inside a row survive', /href="help\.html#h615"/.test(out));
}
// "level" inside prose is not a row
out = DLMarkup.render(C('fgdx', 'At level 5: you learn it.\nAnd more.'), {});
check('prose mentioning a level stays one paragraph', !/hrow/.test(out));

// A javascript: URL in an <hl> must never become an href.
out = DLMarkup.render('<hl>javascript:alert(1)</hl>', {});
check('unsafe scheme is not linked', out.indexOf('href="javascript:') === -1);

let bad = 0;
for (const [name, ok] of cases) {
    console.log((ok ? 'ok   ' : 'FAIL ') + name);
    if (!ok) bad++;
}
console.log(`\n${cases.length - bad}/${cases.length} passed`);
process.exit(bad ? 1 : 0);
