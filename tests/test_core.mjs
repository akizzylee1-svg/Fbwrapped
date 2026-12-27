// Tests for Facebook Wrapped core: parsing, aggregation, slides, zip, pdf.
// Run: node tests/test_core.mjs   (extracts the <script> from ../index.html)
import fs from 'node:fs';
import vm from 'node:vm';
import zlib from 'node:zlib';
import assert from 'node:assert';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const js = html.match(/<script id="app">([\s\S]*)<\/script>/)[1];
const sandbox = { console, TextEncoder, TextDecoder, DecompressionStream, Response, Blob, setTimeout, clearTimeout };
sandbox.window = sandbox; sandbox.module = { exports: {} };
vm.createContext(sandbox);
vm.runInContext(js, sandbox);
const FBW = sandbox.module.exports;
assert.ok(FBW && FBW.createAggregator, 'core exports present');

let passed = 0;
const ok = (name, cond) => { assert.ok(cond, name); passed++; console.log('  ✓', name); };

// ---- Synthetic Facebook export (JSON format, new + old layouts) ----
const ts = (y, m, d, h = 12) => Math.floor(Date.UTC(y, m, d, h) / 1000);
const profile = { profile_v2: { name: { full_name: 'Adafa CafÃ©' }, username: 'adafa' } }; // mojibake on purpose
const posts = [
  { timestamp: ts(2026, 0, 5, 21), data: [{ post: 'Steeze and composure, we move! Steeze forever.' }], title: 'Adafa shared a post' },
  { timestamp: ts(2026, 0, 20, 22), data: [{ post: 'No gree for anybody. Steeze!' }], attachments: [{ data: [{ media: { uri: 'photos/1.jpg' } }] }] },
  { timestamp: ts(2025, 5, 1), data: [{ post: 'Old year post about steeze' }] },
];
const comments = { comments_v2: [
  { timestamp: ts(2026, 1, 2, 23), data: [{ comment: { timestamp: ts(2026, 1, 2, 23), comment: 'Composure always, we move', author: 'Adafa Café' } }], title: 'x' },
  { timestamp: ts(2026, 1, 3), data: [{ comment: { timestamp: ts(2026, 1, 3), comment: 'Nice one!', author: 'Amaka' } }], title: 'y' },
]};
const reactions = { reactions_v2: [
  { timestamp: ts(2026, 2, 1), data: [{ reaction: { reaction: 'LOVE', actor: 'Adafa Café' } }], title: "Adafa Café loved Amaka's post" },
  { timestamp: ts(2026, 2, 2), data: [{ reaction: { reaction: 'HAHA', actor: 'Adafa Café' } }], title: "Adafa Café laughed" },
  { timestamp: ts(2026, 2, 3), data: [{ reaction: { reaction: 'LOVE', actor: 'Adafa Café' } }], title: "Adafa Café loved Tobi's post" },
]};
const friends = { friends_v2: [{ name: 'New Friend', timestamp: ts(2026, 3, 1) }, { name: 'Old Friend', timestamp: ts(2024, 3, 1) }] };
const threadAmaka = {
  participants: [{ name: 'Amaka' }, { name: 'Adafa Café' }], title: 'Amaka',
  messages: [
    { sender_name: 'Amaka', timestamp_ms: ts(2026, 4, 1, 23) * 1000, content: 'secret private words zanzibar' },
    { sender_name: 'Adafa Café', timestamp_ms: ts(2026, 4, 1, 23) * 1000 + 60000, content: 'steeze composure we move' },
    { sender_name: 'Adafa Café', timestamp_ms: ts(2026, 4, 2, 0) * 1000, content: 'steeze again', reactions: [{ reaction: '❤', actor: 'Amaka' }, { reaction: '😂', actor: 'Tobi' }] },
    { sender_name: 'Amaka', timestamp_ms: ts(2025, 4, 2) * 1000, content: 'last year' },
  ],
};
const threadGroup = {
  participants: [{ name: 'Amaka' }, { name: 'Tobi' }, { name: 'Adafa Café' }], title: 'Squad',
  messages: [
    { sender_name: 'Tobi', timestamp_ms: ts(2026, 5, 1) * 1000, content: 'group hello' },
    { sender_name: 'Adafa Café', timestamp_ms: ts(2026, 5, 1, 13) * 1000, content: 'group reply steeze' },
  ],
};

const agg = FBW.createAggregator();
FBW.ingestJson(agg, 'profile_information/profile_information.json', profile);
ok('mojibake name repaired', agg.selfName === 'Adafa Café');
ok('handle detected', agg.handle === '@adafa');
FBW.ingestJson(agg, 'your_facebook_activity/posts/your_posts_1.json', posts);
FBW.ingestJson(agg, 'your_facebook_activity/comments_and_reactions/comments.json', comments);
FBW.ingestJson(agg, 'comments_and_reactions/likes_and_reactions.json', reactions);
FBW.ingestJson(agg, 'friends_and_followers/friends.json', friends);
FBW.ingestJson(agg, 'messages/inbox/amaka_123/message_1.json', threadAmaka);
FBW.ingestJson(agg, 'messages/inbox/squad_456/message_1.json', threadGroup);
// Duplicate upload of the same posts file must not double-count.
FBW.ingestJson(agg, 'posts/your_posts_1.json', posts);

const fin = FBW.finalizeYear(agg, agg.years.get(2026));
const ys = fin.raw;
ok('2026 posts = 2 (2025 excluded, duplicates deduped)', ys.posts === 2);
ok('own comments = 1, received = 1', ys.comments === 1 && ys.commentsReceived === 1);
ok('reactions given = 3, LOVE on top', ys.reactionsGiven === 3 && fin.topReactions[0][0] === 'LOVE');
ok('friends added 2026 = 1', ys.friendsAdded === 1);
ok('messages sent = 3, received = 2', ys.messagesSent === 3 && ys.messagesReceived === 2);
ok('photos counted from attachments', ys.photos === 1);
ok('top word is steeze (own writing only)', fin.topWords[0][0] === 'steeze');
ok('short-word phrases kept ("we move")', (ys.phrases.get('we move') || 0) >= 2);
ok("other people's private words not in vocabulary", !ys.words.has('zanzibar') && !ys.words.has('secret'));
const amaka = fin.people.find(p => p.name === 'Amaka');
const tobi = fin.people.find(p => p.name === 'Tobi');
ok('Amaka exchange = 1 from her + 2 from me in 1:1', amaka && amaka.exchange === 3);
ok('Tobi exchange = 1 (group: only his messages count)', tobi && tobi.exchange === 1);
ok('most-reacted message tracked without content', ys.mostReactedMessage.reactions === 2 && !('content' in ys.mostReactedMessage));
ok('coverage flags set', agg.coverage.posts && agg.coverage.messages && agg.coverage.friends);

// ---- Slides: no fabrication, no private content ----
const slides = FBW.buildAutoSlides(agg, fin, { name: 'Adafa', excerpts: false });
const slideText = JSON.stringify(slides);
ok('slides generated', slides.length >= 8);
ok('no private message content on slides', !slideText.includes('zanzibar') && !slideText.includes('secret private'));
ok('no fabricated most-liked post (export has no like counts)', !slideText.includes('Most loved post'));
ok('summary slide present', slides.some(s => s.summary));
ok('personality traits evidence-based', FBW.personalityFor(agg, fin).length >= 1);

// ---- Manual bonus picks preserved ----
const manualSlides = FBW.buildManualSlides({ entries: { c1: '@AmakaCreates', c13: ['Steeze', 'Composure'] } }, 2026);
ok('manual slides only for filled picks', manualSlides.length === 2);

// ---- ZIP write/read round-trip + deflate entries like Facebook's ----
const zipBytes = FBW.buildZip([{ name: 'a/b.txt', data: new TextEncoder().encode('hello wrapped') }]);
const entries1 = await FBW.readZipEntries(new Blob([zipBytes]));
ok('zip writer/reader round-trip', entries1.length === 1 && (await FBW.zipEntryText(entries1[0])) === 'hello wrapped');

function deflateZip(name, text) {
  const nameB = Buffer.from(name); const raw = Buffer.from(text);
  const comp = zlib.deflateRawSync(raw); const crc = FBW.crc32(new Uint8Array(raw));
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(8, 8);
  local.writeUInt32LE(crc, 14); local.writeUInt32LE(comp.length, 18); local.writeUInt32LE(raw.length, 22);
  local.writeUInt16LE(nameB.length, 26);
  const cen = Buffer.alloc(46);
  cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(20, 4); cen.writeUInt16LE(20, 6); cen.writeUInt16LE(8, 10);
  cen.writeUInt32LE(crc, 16); cen.writeUInt32LE(comp.length, 20); cen.writeUInt32LE(raw.length, 24);
  cen.writeUInt16LE(nameB.length, 28); cen.writeUInt32LE(0, 42);
  const cdOffset = 30 + nameB.length + comp.length;
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(1, 8); end.writeUInt16LE(1, 10);
  end.writeUInt32LE(46 + nameB.length, 12); end.writeUInt32LE(cdOffset, 16);
  return Buffer.concat([local, nameB, comp, cen, nameB, end]);
}
const fbZip = deflateZip('messages/inbox/amaka/message_1.json', JSON.stringify(threadAmaka));
const entries2 = await FBW.readZipEntries(new Blob([fbZip]));
const parsed = JSON.parse(await FBW.zipEntryText(entries2[0]));
ok('deflated Facebook-style zip entry extracted', parsed.messages.length === 4);
ok('path classification', FBW.classifyPath('your_facebook_activity/posts/your_posts_1.json') === 'posts'
  && FBW.classifyPath('messages/inbox/x/message_1.json') === 'messages'
  && FBW.classifyPath('photos/1.jpg') === 'other'
  && FBW.classifyPath('index.html') === 'html');

// ---- PDF builder ----
const fakeJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 0xff, 0xd9]);
const pdf = FBW.buildPdf([{ data: fakeJpeg, w: 720, h: 1280 }, { data: fakeJpeg, w: 720, h: 1280 }], 405, 720);
const pdfText = Buffer.from(pdf).toString('latin1');
ok('pdf header + 2 pages + xref', pdfText.startsWith('%PDF-1.4') && pdfText.includes('/Count 2') && pdfText.includes('startxref'));

// ---- Canvas layout helpers (fake ctx) ----
const fakeCtx = { font: '', measureText: t => ({ width: String(t).length * 10 }) };
const lines = FBW.wrapText(fakeCtx, 'a verylongwordthatkeepsgoing and more words here', 120);
ok('text wrapping hard-splits long words', lines.every(l => fakeCtx.measureText(l).width <= 120));

console.log('\nAll ' + passed + ' checks passed.');
