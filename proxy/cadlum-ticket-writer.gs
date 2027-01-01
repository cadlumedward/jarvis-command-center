// Jarvis AI Office ticket writer/reader. Execute as owner. Token stays in Script Properties.
const BRAIN00 = '1Yiy7i4_IAsAtpdAqJZj8ebboC2F1DkZo';
const INDEX_NAME = '_TICKET_INDEX.json';
const RETIRED = { CI00001: 1, CI00002: 1, CI00003: 1, CI00004: 1, CI00005: 1 };

function tokenOk(t) { return t && t === PropertiesService.getScriptProperties().getProperty('BRAIN_TICKET_TOKEN'); }
function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function folder_(id) { return DriveApp.getFolderById(id || BRAIN00); }
function findTicket(id, folderId) {
  const files = folder_(folderId).getFilesByName(id + '.md');
  return files.hasNext() ? files.next() : null;
}
function parseTicket(md) {
  const head = md.match(/^#\s+(CI\d+)\s+\[([^\]]+)\]\s+(P\d)\s+—\s+(.*)$/m) || [];
  const field = n => (md.match(new RegExp('^- ' + n + ': (.*)$', 'm')) || [])[1] || '';
  const cmd = (md.match(/## Command \(full, no truncation\)\n([\s\S]*?)\n\n## History/) || [])[1] || (head[4] || '');
  const hist = (md.match(/## History\n([\s\S]*?)\n\nAgents:/) || [])[1] || '';
  return { status: (head[2] || 'open').trim(), priority: head[3] || '', command: cmd.trim(), agent: field('Assigned'),
    lane: field('Lane'), creator: field('Creator'), completer: field('Completer'), void_reason: field('Void reason'),
    response: field('Response'), created: field('Created'), history: hist.trim() ? hist.trim().split('\n') : [], raw: md };
}
function readIndex(folderId) {
  const files = folder_(folderId).getFilesByName(INDEX_NAME);
  if (!files.hasNext()) return null;
  try { return JSON.parse(files.next().getBlob().getDataAsString()); } catch (e) { return null; }
}
function writeIndex(folderId, index) {
  const folder = folder_(folderId);
  const files = folder.getFilesByName(INDEX_NAME);
  const body = JSON.stringify(index);
  if (files.hasNext()) files.next().setContent(body);
  else folder.createFile(INDEX_NAME, body, MimeType.PLAIN_TEXT);
}
function upsertIndex(folderId, row) {
  const index = readIndex(folderId) || { updated: Date.now(), tickets: [] };
  const tickets = (index.tickets || []).filter(t => t.ticket_id !== row.ticket_id);
  tickets.push(row);
  writeIndex(folderId, { updated: Date.now(), tickets: tickets });
}
function nextId(folderId) {
  const index = readIndex(folderId);
  let max = 57;
  if (index && index.tickets) index.tickets.forEach(t => {
    const n = parseInt(String(t.ticket_id || '').replace('CI', ''), 10);
    if (n > max) max = n;
  });
  else {
    const files = folder_(folderId).getFiles();
    while (files.hasNext()) {
      const name = files.next().getName();
      const m = /^CI(\d+)\.md$/.exec(name);
      if (m) max = Math.max(max, parseInt(m[1], 10));
    }
  }
  let n = max + 1;
  if (n < 58) n = 58;
  return 'CI' + String(n).padStart(5, '0');
}
function ticketMd(t) {
  const s = (v, n) => String(v == null ? '' : v).slice(0, n || 4000);
  const hist = Array.isArray(t.history) ? t.history.map(h => '- ' + s(h.time || h, 80) + ' ' + s(h.status, 20) + ': ' + s(h.note, 1000)).join('\n') : s(t.history, 4000);
  return '# ' + s(t.id, 20) + ' [' + s(t.status || 'open', 20) + '] ' + s(t.priority || 'P2', 5) + ' — ' + s(t.command, 4000).split('\n')[0] + '\n\n' +
    '- Lane: ' + s(t.lane, 80) + '\n- Assigned: ' + s(t.agent, 40) + '\n- Creator: ' + s(t.creator || t.source, 60) + '\n- Completer: ' + s(t.completer, 60) +
    '\n- Gate: ' + s(t.gate, 80) + '\n- Source: ' + s(t.source, 40) + ' · Created: ' + s(t.created, 60) + ' PH · Updated: ' + s(t.updated, 60) + ' PH\n- Response: ' + (s(t.response, 4000) || '(waiting agent check)') + '\n' +
    (t.status === 'void' ? '- Void reason: ' + s(t.voidReason || t.response, 1000) + '\n' : '') +
    '\n## Command (full, no truncation)\n' + s(t.command, 4000) + '\n\n## History\n' + (hist || '- (none)') +
    '\n\nAgents: never delete. Void needs a reason.\n';
}
function doPost(e) {
  const b = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  if (!tokenOk(b.token)) return out({ ok: false, error: 'bad token' });
  const t = b.ticket || {};
  const folderId = b.folderId || BRAIN00;
  if (b.action === 'update') {
    if (!/^CI\d{5,}$/.test(t.id || '')) return out({ ok: false, error: 'bad ticket id' });
    if (String(t.status || '').toLowerCase() === 'void' && !String(t.response || t.voidReason || '').trim()) return out({ ok: false, error: 'void requires a reason' });
    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      const existing = findTicket(t.id, folderId);
      if (!existing) return out({ ok: false, error: 'ticket not found' });
      const md = existing.getBlob().getDataAsString();
      const cur = parseTicket(md);
      if (t.revision && cur.status && t.revision !== cur.status) return out({ ok: false, error: 'revision mismatch', status: cur.status });
      const stamp = Utilities.formatDate(new Date(), 'Asia/Manila', 'yyyy-MM-dd HH:mm');
      const note = String(t.response || '').slice(0, 1000);
      let next = md.replace(/^#\s+(CI\d+)\s+\[[^\]]+\]/, '# $1 [' + String(t.status || cur.status) + ']');
      if (note) next = next.replace(/^- Response: .*$/m, '- Response: ' + note);
      if (t.agent) next = next.replace(/^- Assigned: .*$/m, '- Assigned: ' + String(t.agent).slice(0, 40));
      if (String(t.status).toLowerCase() === 'void' && next.indexOf('- Void reason:') < 0) next = next.replace('\n## Command', '- Void reason: ' + note + '\n\n## Command');
      next = next.replace('## History\n', '## History\n- ' + stamp + ' PH ' + String(t.status || cur.status) + ': ' + (note || 'Status updated') + '\n');
      existing.setContent(next);
      const saved = parseTicket(next);
      upsertIndex(folderId, { ticket_id: t.id, status: saved.status, command: saved.command, agent: saved.agent, lane: saved.lane, priority: saved.priority, response: saved.response, updated: Date.now() });
      return out({ ok: true, updated: true, id: t.id, lane: saved.lane, status: saved.status });
    } finally { lock.releaseLock(); }
  }
  if (!String(t.command || '').trim()) return out({ ok: false, error: 'command required' });
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    if (t.id && findTicket(t.id, folderId)) return out({ ok: false, error: 'ticket id already exists', id: t.id });
    const id = nextId(folderId);
    if (RETIRED[id] || findTicket(id, folderId)) return out({ ok: false, error: 'refusing to reuse ticket id' });
    t.id = id;
    t.status = t.status || 'open';
    t.created = t.created || Utilities.formatDate(new Date(), 'Asia/Manila', 'yyyy-MM-dd HH:mm');
    t.history = [{ time: t.created, status: 'open', note: 'Created' }];
    const file = folder_(folderId).createFile(id + '.md', b.markdown && !t.id ? b.markdown : ticketMd(t), MimeType.PLAIN_TEXT);
    upsertIndex(folderId, { ticket_id: id, status: 'open', command: t.command, agent: t.agent || '', lane: t.lane || '', priority: t.priority || 'P2', response: '', updated: Date.now() });
    return out({ ok: true, created: true, id: id, fileId: file.getId(), name: file.getName() });
  } finally { lock.releaseLock(); }
}
function doGet(e) {
  const p = (e && e.parameter) || {};
  if (!tokenOk(p.token)) return out({ ok: false, error: 'bad token' });
  if (p.action === 'events') {
    const index = readIndex(p.folderId);
    if (!index) return out({ ok: false, error: 'ticket index missing — rebuild the Brain index before reading events' });
    const since = Number(p.since || 0);
    const offset = Math.max(0, Number(p.offset || 0));
    const limit = Math.min(30, Math.max(1, Number(p.limit || 30)));
    const rows = (index.tickets || []).filter(t => Number(t.updated || 0) > since).sort((a, b) => a.updated - b.updated);
    return out({ ok: true, events: rows.slice(offset, offset + limit), total: rows.length, next: offset + limit < rows.length ? offset + limit : null, server_time: Date.now() });
  }
  if (p.action !== 'status' || !/^CI\d{5,}$/.test(p.id || '')) return out({ ok: false, error: 'bad status request' });
  const f = findTicket(p.id, p.folderId);
  if (!f) return out({ ok: false, error: 'ticket not found' });
  const pt = parseTicket(f.getBlob().getDataAsString());
  delete pt.raw;
  return out({ ok: true, ticket_id: p.id, status: pt.status, priority: pt.priority, command: pt.command, agent: pt.agent, lane: pt.lane, creator: pt.creator, completer: pt.completer, void_reason: pt.void_reason, response: pt.response, history: pt.history, source: 'Brain' });
}
function rebuildTicketIndex() {
  const folder = folder_(BRAIN00);
  const files = folder.getFiles();
  const tickets = [];
  while (files.hasNext()) {
    const f = files.next();
    if (!/^CI\d{5,}\.md$/.test(f.getName())) continue;
    const pt = parseTicket(f.getBlob().getDataAsString());
    tickets.push({ ticket_id: f.getName().replace('.md', ''), status: pt.status, command: pt.command, agent: pt.agent, lane: pt.lane, priority: pt.priority, response: pt.response, updated: f.getLastUpdated().getTime() });
  }
  writeIndex(BRAIN00, { updated: Date.now(), tickets: tickets });
  return tickets.length;
}
