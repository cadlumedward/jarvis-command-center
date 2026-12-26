// Cadlum ticket writer/reader — Apps Script web app (Execute as owner, Anyone).
// Set Script Property BRAIN_TICKET_TOKEN to same value as Worker secret. Never commit token.
const BRAIN00 = '1Yiy7i4_IAsAtpdAqJZj8ebboC2F1DkZo';
function tokenOk(t){ return t && t === PropertiesService.getScriptProperties().getProperty('BRAIN_TICKET_TOKEN'); }
function out(o){ return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function findTicket(id, folderId){
  const folder = DriveApp.getFolderById(folderId || BRAIN00);
  const files = folder.getFilesByName(id + '.md');
  return files.hasNext() ? files.next() : null;
}
function parseTicket(md){
  const head = md.match(/^#\s+(CI\d+)\s+\[([^\]]+)\]\s+(P\d)\s+—\s+(.*)$/m) || [];
  const field = n => (md.match(new RegExp('^- ' + n + ': (.*)$','m')) || [])[1] || '';
  const cmd = (md.match(/## Command \(full, no truncation\)\n([\s\S]*?)\n\n## History/) || [])[1] || (head[4]||'');
  const hist = (md.match(/## History\n([\s\S]*?)\n\nAgents:/) || [])[1] || '';
  return {status:(head[2]||'open').trim(),priority:head[3]||'',command:cmd.trim(),agent:field('Assigned'),
    creator:field('Creator'),completer:field('Completer'),void_reason:field('Void reason'),
    response:field('Response'),history:hist.trim()?hist.trim().split('\n'):[]};
}
function doPost(e){
  const b = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  if(!tokenOk(b.token)) return out({ok:false,error:'bad token'});
  const t = b.ticket || {};
  if(!/^CI\d{5,}$/.test(t.id || '')) return out({ok:false,error:'bad ticket id'});
  const existing = findTicket(t.id, b.folderId);
  if(existing){ existing.setContent(b.markdown || ''); return out({ok:true,duplicate:true,fileId:existing.getId(),name:existing.getName()}); }
  const f = DriveApp.getFolderById(b.folderId || BRAIN00).createFile(t.id + '.md', b.markdown || '', MimeType.PLAIN_TEXT);
  return out({ok:true,fileId:f.getId(),name:f.getName()});
}
function doGet(e){
  const p = (e && e.parameter) || {};
  if(!tokenOk(p.token)) return out({ok:false,error:'bad token'});
  if(p.action === 'events'){
    const since = Number(p.since || 0), folder = DriveApp.getFolderById(p.folderId || BRAIN00);
    const files = folder.getFiles(), events = [];
    while(files.hasNext()){ const f = files.next();
      if(/^CI\d{5,}\.md$/.test(f.getName()) && f.getLastUpdated().getTime() > since){
        const md = f.getBlob().getDataAsString(); const pt = parseTicket(md);
        events.push({ticket_id:f.getName().replace('.md',''),...pt,updated:f.getLastUpdated().getTime()});
      } }
    return out({ok:true,events:events.sort((a,b)=>a.updated-b.updated),server_time:Date.now()});
  }
  if(p.action !== 'status' || !/^CI\d{5,}$/.test(p.id || '')) return out({ok:false,error:'bad status request'});
  const f = findTicket(p.id, p.folderId);
  if(!f) return out({ok:false,error:'ticket not found'});
  const md = f.getBlob().getDataAsString(); const pt = parseTicket(md);
  return out({ok:true,ticket_id:p.id,...pt,source:'Brain'});
}
