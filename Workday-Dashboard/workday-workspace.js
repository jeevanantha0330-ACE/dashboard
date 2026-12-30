(() => {
  'use strict';
  const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
  const fields=['Server name','Type','OS','Version','CPU','Memory','Disk / filesystem','Total value','Used','Available','Uptime','Time stamp','Date'];
  const widgets={schedule:'Today’s schedule',metrics:'Summary cards',trend:'Work hours trend',nature:'Work by nature',priority:'Priority mix',projects:'Project progress',recent:'Recent work'};
  const reminders=[['off','No reminder'],['0','At start time'],['5','5 minutes before'],['10','10 minutes before'],['15','15 minutes before'],['30','30 minutes before'],['60','1 hour before']];
  let api, detailKind='', detailRows=[], detailColumns=[], detailTitle='', exportScope='';
  const state=()=>api.getState(), esc=v=>api.esc(v);
  const id=()=>crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random().toString(16).slice(2);
  const section=(title,columns,rows)=>({title,columns,rows});
  const save=()=>{api.persist();api.renderAll();};
  function ensure(){
    const s=state();
    s.inventory=Array.isArray(s.inventory)?s.inventory:[];
    s.inventoryFields=Array.isArray(s.inventoryFields)&&s.inventoryFields.length?s.inventoryFields:[...fields];
    s.inventoryColumns=Array.isArray(s.inventoryColumns)?s.inventoryColumns.filter(c=>s.inventoryFields.includes(c)):[...fields];
    if(!s.inventoryColumns.includes('Server name'))s.inventoryColumns.unshift('Server name');
    s.config={defaultReminder:'0',widgets:Object.keys(widgets),...(s.config||{})};
    if(!Array.isArray(s.config.widgets))s.config.widgets=Object.keys(widgets);
    s.reminderHistory=Array.isArray(s.reminderHistory)?s.reminderHistory:[];
  }
  function reminderOptions(selected='0'){
    return reminders.map(([v,n])=>'<option value="'+v+'" '+(String(selected)===v?'selected':'')+'>'+n+'</option>').join('');
  }
  function applyWidgets(){
    if(!api)return;
    $$('[data-widget]').forEach(el=>{el.hidden=!state().config.widgets.includes(el.dataset.widget);});
    $$('#view-overview .grid:not([data-widget])').forEach(el=>{el.hidden=[...el.children].every(c=>c.hidden);});
  }
  function onView(view){
    $('#homeProfile').hidden=view!=='home';
    $('#sectionExport').hidden=view==='home';
    window.WorkdayUI.closeMenus();
    if(view==='overview')applyWidgets();
  }
  function render(view){
    onView(view);
    if(view==='home')$('#homeGreeting').textContent='Welcome, '+(state().profile.name||'there');
    if(view==='inventory')renderInventory();
    if(view==='columns')renderConfig();
    if(view==='schedule')renderReminderStatus();
  }
  function inventoryRows(){
    const q=($('#inventorySearch')?.value||'').toLowerCase(), type=$('#inventoryType')?.value||'';
    return state().inventory.filter(r=>JSON.stringify(r).toLowerCase().includes(q)&&(!type||r.Type===type));
  }
  function renderInventory(){
    const cols=state().inventoryColumns, rows=inventoryRows();
    $('#inventoryHead').innerHTML='<tr><th>S.No</th>'+cols.map(c=>'<th>'+esc(c)+'</th>').join('')+'<th>Actions</th></tr>';
    $('#inventoryBody').innerHTML=rows.length?rows.map((r,i)=>'<tr><td>'+(i+1)+'</td>'+cols.map(c=>'<td>'+esc(r[c]||'')+'</td>').join('')+'<td class="inventory-actions">'+['inventory-detail','edit-inventory','delete-inventory'].map((a,j)=>'<button class="button sm '+(j===2?'danger':'')+'" data-ws-action="'+a+'" data-id="'+esc(r.id)+'">'+['Details','Edit','Delete'][j]+'</button>').join(' ')+'</td></tr>').join(''):'<tr><td class="empty" colspan="'+(cols.length+2)+'">No matching server records. Add a server or change the filters.</td></tr>';
  }
  function inventoryForm(item){
    const now=new Date(), row=item||{'Server name':'',Type:'Linux',Date:api.localDate(),'Time stamp':now.toTimeString().slice(0,5)};
    const cols=[...new Set(['Server name','Type',...state().inventoryColumns,'Date'])];
    const inputs=cols.map(c=>{
      const value=row[c]||'';
      if(c==='Type')return '<div class="field"><label>Type</label><select name="Type">'+['Windows','Linux','Other'].map(t=>'<option '+(value===t?'selected':'')+'>'+t+'</option>').join('')+'</select></div>';
      const type=c==='Date'?'date':c==='Time stamp'?'time':'text';
      return '<div class="field"><label>'+esc(c)+'</label><input name="'+esc(c)+'" type="'+type+'" value="'+esc(value)+'" '+(c==='Server name'||c==='Date'?'required':'')+'></div>';
    }).join('');
    api.modal(item?'Edit server record':'Add server record','<form id="inventoryForm" class="modal-form" data-id="'+esc(item?.id||'')+'">'+inputs+'<div class="modal-actions"><button type="button" class="button" data-action="close-modal">Cancel</button><button class="button primary">Save record</button></div></form>');
  }
  function inventoryDetail(row){
    if(!row)return;
    api.modal('Server details','<div class="notification-list">'+state().inventoryFields.map(c=>'<article class="notification-entry"><b>'+esc(c)+'</b><small>'+esc(row[c]||'—')+'</small></article>').join('')+'</div><div class="modal-actions"><button class="button primary" data-ws-action="edit-inventory" data-id="'+esc(row.id)+'">Edit record</button></div>');
  }
  function renderConfig(){
    const s=state();
    $('#workspaceConfig').innerHTML='<div class="config-group"><h3>Overview widgets</h3><p class="config-note">Choose the cards shown in Overview. Schedule stays at the top when enabled.</p><div class="config-checks">'+Object.entries(widgets).map(([k,n])=>'<label><input type="checkbox" data-widget-option="'+k+'" '+(s.config.widgets.includes(k)?'checked':'')+'>'+n+'</label>').join('')+'</div></div>'+
    '<div class="config-group"><h3>Server inventory columns</h3><p class="config-note">Choose fields shown in inventory and its exports.</p><div class="config-options">'+['all','basic','capacity'].map((p,i)=>'<button class="button sm" data-ws-action="preset-'+p+'">'+['All fields','Basic','Capacity'][i]+'</button>').join('')+'</div><div class="config-checks" style="margin-top:10px">'+s.inventoryFields.map(c=>'<label><input type="checkbox" data-inventory-option="'+esc(c)+'" '+(s.inventoryColumns.includes(c)?'checked':'')+' '+(c==='Server name'?'disabled':'')+'>'+esc(c)+'</label>').join('')+'</div><form id="inventoryFieldForm" class="field-row" style="margin-top:10px"><input class="control" name="field" placeholder="Custom inventory field" required><button class="button">Add field</button></form></div>'+
    '<div class="config-group"><h3>Schedule reminders</h3><label class="field"><span>Default reminder for new blocks</span><select class="control" id="defaultReminder">'+reminderOptions(s.config.defaultReminder)+'</select></label><div class="reminder-banner"><div><b>Browser notifications</b><small id="notificationStatus"></small></div><button class="button" data-ws-action="notifications" id="notificationButton">Enable notifications</button></div><p class="config-note">Reminders are checked while the dashboard is open. Browser permission is needed for desktop notifications.</p></div>';
    renderReminderStatus();
  }
  function read(key,fallback){try{return localStorage.getItem(key)||fallback;}catch{return fallback;}}
  function write(key,value){try{localStorage.setItem(key,value);}catch{}}
  function renderReminderStatus(){
    const supported='Notification' in window, enabled=read('workday-notifications','false')==='true';
    const status=!supported?'Desktop notifications are unavailable in this browser.':Notification.permission==='denied'?'Permission denied. Change browser settings.':enabled&&Notification.permission==='granted'?'Desktop notifications enabled.':'Desktop notifications off.';
    $$('#notificationStatus,.notification-status').forEach(el=>{el.textContent=status;});
    $$('#notificationButton,.notification-button').forEach(el=>{el.textContent=enabled&&supported&&Notification.permission==='granted'?'Disable notifications':'Enable notifications';});
  }
  async function toggleNotifications(){
    if(!('Notification' in window)){api.notify('Desktop notifications are unavailable.');return;}
    if(read('workday-notifications','false')==='true'&&Notification.permission==='granted')write('workday-notifications','false');
    else {
      try{const p=await Notification.requestPermission();write('workday-notifications',String(p==='granted'));if(p!=='granted')api.notify('Desktop notifications were not enabled.');}
      catch{api.notify('Desktop notifications are unavailable.');}
    }
    renderReminderStatus();
  }
  function updateBell(){
    const count=state().reminderHistory.filter(n=>!n.read).length, badge=$('#reminderBadge');
    if(badge){badge.textContent=count>99?'99+':String(count);badge.hidden=!count;}
  }
  function openReminderCenter(){
    const entries=state().reminderHistory;
    api.modal('Notifications','<div class="notification-list">'+(entries.length?entries.map(n=>'<article class="notification-entry '+(n.read?'':'unread')+'"><b>'+esc(n.title)+'</b><small>'+esc(n.message)+'</small><time>'+esc(new Date(n.created).toLocaleString())+'</time></article>').join(''):'<p class="config-note">No reminders yet.</p>')+'</div><div class="modal-actions"><button class="button" data-ws-action="notifications">Toggle desktop notifications</button><button class="button primary" data-ws-action="read-reminders">Mark all read</button></div>');
  }
  function checkReminders(){
    const now=new Date(),s=state(),seen=new Set(s.reminderHistory.map(n=>n.key));let changed=false;
    for(let offset=0;offset<=1;offset++){
      const day=new Date(now);day.setDate(day.getDate()+offset);const date=api.localDate(day);
      for(const e of s.events.filter(e=>api.eventOccurs(e,date))){
        if(e.reminder==='off')continue;
        const minutes=Number(e.reminder??0),due=new Date(date+'T'+e.time+':00').getTime()-minutes*60000;
        const key=e.id+'|'+date+'|'+e.time+'|'+minutes;
        if(Number.isFinite(due)&&now.getTime()>=due&&now.getTime()-due<90000&&!seen.has(key)){
          seen.add(key);changed=true;
          const message=e.title+' at '+e.time+(minutes?' · '+minutes+' minutes away':'');
          s.reminderHistory.unshift({key,title:'Schedule reminder',message,created:now.toISOString(),read:false});
          api.notify('Reminder · '+message);
          if('Notification' in window&&Notification.permission==='granted'&&read('workday-notifications','false')==='true'){
            try{new Notification('Workday reminder',{body:message});}catch{}
          }
        }
      }
    }
    if(changed){s.reminderHistory=s.reminderHistory.slice(0,500);api.persist();}
    updateBell();
  }
  function logRow(r){
    return Object.fromEntries(state().columns.map(c=>{const k=c.toLowerCase();return [c,r[k]??r[k.replace(/\s/g,'')]??r[c]??''];}));
  }
  function logsSection(logs=state().logs,title='Work log'){return section(title,state().columns,logs.map(logRow));}
  function projectsSection(rows=state().projects){return section('Projects',['Project','Owner','Progress','Due date','Status'],rows.map(p=>({Project:p.name,Owner:p.owner,Progress:p.progress+'%','Due date':p.due,Status:p.status})));}
  function eventsSection(rows=state().events,date){return section('Schedule',['Date','Time','Activity','Details','Repeat','Reminder'],rows.map(e=>({Date:date||e.date,Time:e.time,Activity:e.title,Details:e.detail,Repeat:e.repeat,Reminder:reminders.find(r=>r[0]===String(e.reminder??'0'))?.[1]||'At start time'})));}
  function inventorySection(rows=state().inventory){const cols=['S.No',...state().inventoryColumns];return section('Server inventory',cols,rows.map((r,i)=>({...r,'S.No':i+1})));}
  function visibleLogs(){
    const q=($('#logSearch')?.value||'').toLowerCase(),status=$('#filterStatus')?.value||'',priority=$('#filterPriority')?.value||'',nature=$('#filterNature')?.value||'';
    return state().logs.filter(r=>JSON.stringify(r).toLowerCase().includes(q)&&(!status||r.status===status)&&(!priority||r.priority===priority)&&(!nature||r.nature===nature));
  }
  function configSection(){
    const s=state();
    return section('Configuration',['Setting','Value'],[
      ...s.columns.map((c,i)=>({Setting:'Work log column '+(i+1),Value:c})),
      ...s.inventoryColumns.map((c,i)=>({Setting:'Inventory column '+(i+1),Value:c})),
      ...Object.entries(widgets).map(([k,n])=>({Setting:n,Value:s.config.widgets.includes(k)?'Visible':'Hidden'})),
      {Setting:'Default reminder',Value:reminders.find(r=>r[0]===s.config.defaultReminder)?.[1]||'At start time'}
    ]);
  }
  function overviewSections(){
    const s=state(),today=api.localDate(),daily=s.logs.filter(x=>x.date===today),start=new Date();start.setDate(start.getDate()-6);
    const range=$('#trendRange').value,trend=s.logs.filter(x=>range==='month'?x.date.slice(0,7)===today.slice(0,7):x.date>=api.localDate(start)&&x.date<=today);
    const w=s.config.widgets,out=[];
    if(w.includes('schedule'))out.push(eventsSection(s.events.filter(e=>api.eventOccurs(e,today)),today));
    if(w.includes('metrics'))out.push(section('Summary',['Metric','Value'],[{Metric:'Completed today',Value:daily.filter(x=>x.status==='Done').length},{Metric:'Hours today',Value:daily.reduce((n,x)=>n+(+x.duration||0),0)},{Metric:'High priority open today',Value:daily.filter(x=>x.priority==='High'&&x.status!=='Done').length},{Metric:'Active projects',Value:s.projects.filter(x=>x.status==='Active').length}]));
    if(w.includes('trend'))out.push(logsSection(trend,'Work hours trend'));
    if(w.includes('nature'))out.push(logsSection(daily,'Work by nature'));
    if(w.includes('priority'))out.push(logsSection(s.logs.filter(x=>x.status!=='Done'),'Priority mix'));
    if(w.includes('projects'))out.push(projectsSection(s.projects.filter(x=>x.status==='Active')));
    if(w.includes('recent'))out.push(logsSection([...s.logs].sort((a,b)=>(b.date+b.start).localeCompare(a.date+a.start)).slice(0,5),'Recent work'));
    return out.length?out:[section('Overview',['Metric','Value'],[])];
  }
  function sectionsFor(scope){
    const s=state();
    if(scope==='worklog')return [logsSection(visibleLogs())];
    if(scope==='projects')return [projectsSection()];
    if(scope==='schedule'){const date=$('#scheduleDate').value||api.localDate();return [eventsSection(s.events.filter(e=>api.eventOccurs(e,date)).sort((a,b)=>a.time.localeCompare(b.time)),date)];}
    if(scope==='inventory')return [inventorySection(inventoryRows())];
    if(scope==='columns')return [configSection()];
    if(scope==='overview')return overviewSections();
    if(scope==='detail')return [section(detailTitle,detailColumns,detailRows)];
    if(scope==='workspace')return [logsSection(),projectsSection(),eventsSection(),inventorySection(),configSection(),section('Reminder history',['Time','Message','Read'],s.reminderHistory.map(n=>({Time:n.created,Message:n.message,Read:n.read?'Yes':'No'}))),section('Profile',['Field','Value'],Object.entries(s.profile).filter(([k])=>k!=='photoData').map(([Field,Value])=>({Field,Value})))];
    return [section('Export',['Value'],[])];
  }
  function openExport(scope,preferred){
    exportScope=scope==='current'?( $('.view.active')?.id.replace('view-','')||'home'):scope;
    if(exportScope==='home')exportScope='workspace';
    const titles={workspace:'Entire workspace',overview:'Overview',worklog:'Work log',projects:'Projects',schedule:'Selected schedule day',inventory:'Server inventory',columns:'Configuration',detail:detailTitle};
    const title=titles[exportScope]||'Section',preferredFormat={word:'docx',excel:'xlsx'}[preferred]||preferred||'csv';
    api.modal('Export '+esc(title),'<form id="workspaceExportForm" class="modal-form"><div class="field full"><label>File format</label><div class="export-formats">'+[['csv','CSV'],['pdf','PDF'],['docx','Word (.docx)'],['xlsx','Excel (.xlsx)']].map(([v,n])=>'<label><input type="radio" name="format" value="'+v+'" '+(v===preferredFormat?'checked':'')+'>'+n+'</label>').join('')+'</div></div><div class="field full"><label>File name</label><input name="filename" value="'+esc(exportScope==='worklog'?(state().exportName||'workday-log'):title.toLowerCase().replace(/\s+/g,'-'))+'" required></div><div class="field full"><span class="config-note">Exports '+esc(title.toLowerCase())+' data.</span></div><div class="modal-actions"><button type="button" class="button" data-action="close-modal">Cancel</button><button class="button primary">Download</button></div></form>');
  }
  async function submitExport(form){
    const d=new FormData(form),format=String(d.get('format')),filename=String(d.get('filename')).trim().replace(/[^\w-]+/g,'-')||'workday-export';
    const button=form.querySelector('button:not([type])');button.disabled=true;
    try{
      const response=await fetch('/api/export',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({format,sections:sectionsFor(exportScope)})});
      if(!response.ok){const error=await response.json();throw Error(error.error||'Export failed.');}
      const url=URL.createObjectURL(await response.blob()),a=document.createElement('a');a.href=url;a.download=filename+'.'+format;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
      api.closeModal();api.notify('Export downloaded');
    }catch(e){api.notify(e.message);button.disabled=false;}
  }
  const detailNames={schedule:'Today’s schedule',done:'Completed work',hours:'Hours logged',high:'High priority open',trend:'Work hours trend',nature:'Work by nature',priority:'Priority mix',projects:'Project progress',recent:'Recent work'};
  function showDetail(kind){
    if(!detailNames[kind])return;
    detailKind=kind;detailTitle=detailNames[kind];
    const range=kind==='trend'?'week':['priority','recent'].includes(kind)?'all':'today';
    const selector=kind==='schedule'?'<input class="control" type="date" id="detailDate" value="'+api.localDate()+'" aria-label="Schedule date">':kind==='projects'?'':'<select class="control" id="detailRange" aria-label="Date range">'+[['today','Today'],['week','Last 7 days'],['month','This month'],['all','All time']].map(([v,n])=>'<option value="'+v+'" '+(v===range?'selected':'')+'>'+n+'</option>').join('')+'</select>';
    api.modal(esc(detailTitle),'<div class="detail-tools">'+selector+'<input class="control" id="detailSearch" placeholder="Filter records…" aria-label="Filter records"><button class="button" data-ws-export="detail">Export details</button></div><div class="detail-summary" id="detailSummary"></div><div class="detail-bars" id="detailBars"></div><div class="detail-table"><table class="table"><thead id="detailHead"></thead><tbody id="detailBody"></tbody></table></div>');
    $('#modal').classList.add('wide');renderDetail();
  }
  function renderDetail(){
    if(!$('#detailBody'))return;
    const s=state(),kind=detailKind,range=$('#detailRange')?.value||'all',today=api.localDate(),start=new Date();start.setDate(start.getDate()-6);
    const from=range==='today'?today:range==='week'?api.localDate(start):range==='month'?today.slice(0,7)+'-01':'';
    const to=range==='month'?today.slice(0,7)+'-31':range==='all'?'9999-12-31':today;
    const query=($('#detailSearch').value||'').toLowerCase();
    let records=[],cols=[],type='log',rows=[],groups=new Map();
    const logs=s.logs.filter(r=>r.date>=from&&r.date<=to);
    if(kind==='schedule'){
      const day=$('#detailDate').value||today;type='event';cols=['Time','Activity','Details','Repeat'];
      records=s.events.filter(e=>api.eventOccurs(e,day)).sort((a,b)=>a.time.localeCompare(b.time));
      rows=records.map(e=>({Time:e.time,Activity:e.title,Details:e.detail,Repeat:e.repeat}));
    }else if(kind==='projects'){
      type='project';cols=['Project','Owner','Progress','Status','Due date'];
      records=s.projects.filter(p=>p.status==='Active');rows=records.map(p=>({Project:p.name,Owner:p.owner,Progress:p.progress+'%',Status:p.status,'Due date':p.due}));
      records.forEach(p=>groups.set(p.name,Number(p.progress)||0));
    }else{
      records=logs.filter(r=>kind==='done'?r.status==='Done':kind==='high'?r.priority==='High'&&r.status!=='Done':kind==='priority'?r.status!=='Done':true);
      cols=['Date','Activity','Nature','Priority','Status','Duration'];rows=records.map(r=>({Date:r.date,Activity:r.activity,Nature:r.nature,Priority:r.priority,Status:r.status,Duration:r.duration}));
      const groupField=kind==='priority'?'priority':kind==='nature'?'nature':kind==='trend'?'date':'status';
      records.forEach(r=>{const k=r[groupField]||'Other';groups.set(k,(groups.get(k)||0)+(kind==='trend'||kind==='nature'?Number(r.duration)||0:1));});
    }
    const filtered=rows.map((r,i)=>({r,record:records[i]})).filter(x=>JSON.stringify(x.r).toLowerCase().includes(query));
    detailColumns=cols;detailRows=filtered.map(x=>x.r);
    $('#detailSummary').textContent=filtered.length+' matching record'+(filtered.length===1?'':'s');
    const max=Math.max(1,...groups.values());
    $('#detailBars').innerHTML=[...groups].slice(0,12).map(([k,v])=>'<div class="detail-bar"><span>'+esc(k)+'</span><div class="progress-track"><i style="--w:'+(v/max*100)+'%"></i></div><b>'+esc(Number(v.toFixed(2)))+'</b></div>').join('');
    $('#detailHead').innerHTML='<tr>'+cols.map(c=>'<th>'+esc(c)+'</th>').join('')+'<th>Action</th></tr>';
    $('#detailBody').innerHTML=filtered.length?filtered.map(({r,record})=>'<tr>'+cols.map(c=>'<td>'+esc(r[c]??'')+'</td>').join('')+'<td><button class="button sm" data-ws-edit="'+type+'" data-id="'+esc(record.id)+'">Edit</button></td></tr>').join(''):'<tr><td class="empty" colspan="'+(cols.length+1)+'">No matching records.</td></tr>';
  }
  function editRecord(type,key){
    const s=state(),list=type==='log'?s.logs:type==='project'?s.projects:s.events,r=list.find(x=>x.id===key);
    if(r){if(type==='log')api.logForm(r);else if(type==='project')api.projectForm(r);else api.eventForm(r);}
  }
  function onClick(e){
    const exp=e.target.closest('[data-ws-export]');if(exp){openExport(exp.dataset.wsExport);return;}
    const edit=e.target.closest('[data-ws-edit]');if(edit){editRecord(edit.dataset.wsEdit,edit.dataset.id);return;}
    const a=e.target.closest('[data-ws-action]');
    if(a){
      const act=a.dataset.wsAction,s=state(),r=s.inventory.find(x=>x.id===a.dataset.id);
      if(act==='profile')api.go('profile');
      if(act==='new-inventory')inventoryForm();
      if(act==='edit-inventory'&&r)inventoryForm(r);
      if(act==='inventory-detail')inventoryDetail(r);
      if(act==='delete-inventory'&&r&&confirm('Delete this server record?')){s.inventory=s.inventory.filter(x=>x.id!==r.id);save();api.notify('Server record deleted');}
      if(act==='notifications')toggleNotifications();
      if(act==='reminder-center')openReminderCenter();
      if(act==='read-reminders'){s.reminderHistory.forEach(n=>n.read=true);api.persist();updateBell();api.closeModal();}
      if(act.startsWith('preset-')){
        const preset=act.slice(7);
        s.inventoryColumns=preset==='all'?[...s.inventoryFields]:preset==='basic'?['Server name','Type','OS','Version','Date']:['Server name','Type','CPU','Memory','Disk / filesystem','Total value','Used','Available','Uptime','Date'];
        s.inventoryColumns=s.inventoryColumns.filter(c=>s.inventoryFields.includes(c));save();
      }
      return;
    }
    const panel=e.target.closest('[data-ws-detail]');
    if(panel&&!e.target.closest('button,select,input,a,textarea'))showDetail(panel.dataset.wsDetail);
  }
  function onChange(e){
    const t=e.target,s=state();
    if(t.matches('[data-widget-option]')){const k=t.dataset.widgetOption;s.config.widgets=t.checked?[...new Set([...s.config.widgets,k])]:s.config.widgets.filter(x=>x!==k);save();}
    if(t.matches('[data-inventory-option]')){const k=t.dataset.inventoryOption;s.inventoryColumns=t.checked?s.inventoryFields.filter(c=>s.inventoryColumns.includes(c)||c===k):s.inventoryColumns.filter(c=>c!==k);save();}
    if(t.id==='defaultReminder'){s.config.defaultReminder=t.value;api.persist();api.notify('Default reminder saved');}
    if(t.id==='inventoryType')renderInventory();
    if(t.id==='detailRange'||t.id==='detailDate')renderDetail();
  }
  function onSubmit(e){
    const f=e.target;if(!['workspaceExportForm','inventoryForm','inventoryFieldForm'].includes(f.id))return;
    e.preventDefault();if(f.id==='workspaceExportForm'){submitExport(f);return;}
    const s=state(),d=Object.fromEntries(new FormData(f));
    if(f.id==='inventoryForm'){
      const row=s.inventory.find(x=>x.id===f.dataset.id);
      if(row)Object.assign(row,d);else s.inventory.push({...d,id:id()});
      api.closeModal();save();api.notify('Server record saved');
    }else{
      const field=String(d.field||'').trim().slice(0,60);
      if(!field||s.inventoryFields.some(c=>c.toLowerCase()===field.toLowerCase())||['s.no','id','__proto__','constructor','prototype'].includes(field.toLowerCase())){api.notify('Choose a unique field name.');return;}
      s.inventoryFields.push(field);s.inventoryColumns.push(field);save();api.notify('Inventory field added');
    }
  }
  function parseSchedule(text){
    const q=text.toLowerCase(),now=new Date();let date='',dateToken='';
    const iso=q.match(/\b\d{4}-\d{2}-\d{2}\b/),day=q.match(/\b(today|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/);
    if(iso){date=dateToken=iso[0];}
    else if(day){
      dateToken=day[0];
      if(day[0]==='tomorrow')now.setDate(now.getDate()+1);
      else if(day[0]!=='today'){
        const n=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'].indexOf(day[0]);
        let delta=(n-now.getDay()+7)%7;if(!delta)delta=7;now.setDate(now.getDate()+delta);
      }
      date=api.localDate(now);
    }
    let time='',token='';
    const ampm=q.match(/\b(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)\b/),clock=q.match(/\b(?:at|for)\s+(\d{1,2}):(\d{2})\b/);
    if(ampm){
      let h=+ampm[1],m=+(ampm[2]||0);
      if(h>=1&&h<=12&&m<60){h=h%12+(ampm[3].startsWith('p')?12:0);time=String(h).padStart(2,'0')+':'+String(m).padStart(2,'0');token=ampm[0];}
    }else if(clock&&+clock[1]<24&&+clock[2]<60){time=clock[1].padStart(2,'0')+':'+clock[2];token=clock[0];}
    let title=text.trim().replace(/^(make|add|create|book)\s+(a\s+)?(schedule|time block|calendar event|meeting|reminder)\s*(for\s+|called\s+|titled\s+)?/i,m=>/meeting/i.test(m)?'Meeting ':'').replace(/^schedule\s+(a\s+)?/i,'').replace(/^remind me\s+(to\s+)?/i,'');
    if(token){const index=title.toLowerCase().indexOf(token);if(index>=0)title=title.slice(0,index)+title.slice(index+token.length);title=title.replace(/\b(at|for)\s*$/i,'');}
    if(dateToken){const index=title.toLowerCase().indexOf(dateToken);if(index>=0)title=title.slice(0,index)+title.slice(index+dateToken.length);title=title.replace(/\b(on|next|at|for)\s*$/i,'');}
    title=title.replace(/\b(daily|weekdays|weekly)\b/ig,'').replace(/[,.!?]+$/,'').replace(/\s+/g,' ').trim();
    const repeat=/\bweekdays\b/i.test(text)?'Weekdays':/\bdaily\b/i.test(text)?'Daily':/\bweekly\b/i.test(text)?'Weekly':'Never';
    if(date&&(!/^\d{4}-\d{2}-\d{2}$/.test(date)||Number.isNaN(new Date(date+'T00:00:00').getTime())))date='';
    return {date,time,title,repeat,detail:'',reminder:state().config.defaultReminder};
  }
  function runCommand(text){
    const q=text.trim(),lower=q.toLowerCase(),s=state();
    if(/^(make|add|create|book|schedule|remind me)\b/.test(lower)&&/\b(schedule|meeting|time block|calendar event|reminder|remind me|appointment)\b/.test(lower)){
      const event=parseSchedule(q);
      if(!event.date||!event.time||!event.title){api.eventForm({...event,date:event.date||api.localDate(),time:event.time||'13:00'});return 'I opened a time-block draft. Check the date, time, and title before saving.';}
      if(new Date(event.date+'T'+event.time+':00').getTime()<Date.now()){api.eventForm(event);return 'That time is in the past. I opened the draft so you can adjust it.';}
      s.events.push({id:id(),...event});api.persist();api.renderAll();$('#scheduleDate').value=event.date;api.go('schedule');api.notify('Time block added');
      return 'Scheduled '+event.title+' for '+event.date+' at '+event.time+'.';
    }
    const nav=lower.match(/^(?:open|go to|navigate to|show)\s+(?:the\s+)?(home|overview|work log|projects|schedule|profile|server inventory|inventory|configuration|settings|log columns)\s*[.!]?$/);
    if(nav){const dest={'home':'home','overview':'overview','work log':'worklog','projects':'projects','schedule':'schedule','profile':'profile','server inventory':'inventory','inventory':'inventory','configuration':'columns','settings':'columns','log columns':'columns'}[nav[1]];api.go(dest);return 'Opened '+nav[1]+'.';}
    if(/^(add|create|new)\s+(a\s+)?(server|inventory record)\b/.test(lower)){inventoryForm();return 'I opened a server record form.';}
    if(/^(add|create|new)\s+(a\s+)?project\b/.test(lower)){const name=q.replace(/^(add|create|new)\s+(a\s+)?project\s*/i,'').trim();api.projectForm({name,owner:s.profile.role,progress:0,due:'',status:'Active'});return 'I opened a project draft for review.';}
    const done=q.match(/^(?:mark|complete)\s+(.+?)(?:\s+(?:as\s+)?done)?[.!]?$/i);
    if(done){const matches=s.logs.filter(x=>x.activity.toLowerCase()===done[1].trim().toLowerCase());if(matches.length!==1)return 'I could not find one exact activity title. Open the work log and edit the matching entry.';matches[0].status='Done';api.persist();api.renderAll();api.notify('Activity marked done');return 'Marked '+matches[0].activity+' as done.';}
    const theme=lower.match(/^(?:set|change|switch)(?:\s+to)?\s+(dark|light)(?:\s+mode|\s+theme)?[.!]?$/);
    if(theme){$('#themeSelect').value=theme[1];$('#themeSelect').dispatchEvent(new Event('change'));return 'Theme changed to '+theme[1]+'.';}
    const font=lower.match(/^(?:set|change)\s+(?:text|font)(?:\s+size)?\s+(small|default|large|extra large)[.!]?$/);
    if(font){$('#fontSelect').value=font[1]==='default'?'normal':font[1]==='extra large'?'xlarge':font[1];$('#fontSelect').dispatchEvent(new Event('change'));return 'Text size updated.';}
    const exp=lower.match(/^(?:export|download)(?:\s+(?:the|my))?\s+(workspace|overview|work log|projects|schedule|inventory|configuration)(?:\s+(?:as|in)\s+(csv|pdf|word|excel))?[.!]?$/);
    if(exp){const scope={'workspace':'workspace','overview':'overview','work log':'worklog','projects':'projects','schedule':'schedule','inventory':'inventory','configuration':'columns'}[exp[1]];openExport(scope,exp[2]);return 'The export dialog is open.';}
    return null;
  }
  function init(hooks){
    api=hooks;ensure();
    $('#settingsToggle').closest('.settings-wrap').insertAdjacentHTML('beforebegin','<button class="button reminder-trigger" data-ws-action="reminder-center" aria-label="Open notifications"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M9 20a3 3 0 0 0 6 0"/></svg><span id="reminderBadge" hidden></span></button>');
    $('#view-columns').insertAdjacentHTML('beforeend','<article class="panel workspace-config" id="workspaceConfig"></article>');
    $('#view-schedule .panel').insertAdjacentHTML('beforeend','<div class="reminder-banner"><div><b>Schedule reminders</b><small class="notification-status"></small></div><button class="button notification-button" data-ws-action="notifications">Enable notifications</button></div><p class="config-note">Reminders are checked while this dashboard is open.</p>');
    document.addEventListener('click',onClick);document.addEventListener('change',onChange);document.addEventListener('submit',onSubmit);
    document.addEventListener('input',e=>{if(e.target.id==='inventorySearch')renderInventory();if(e.target.id==='detailSearch')renderDetail();});
    document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('[data-ws-detail]')){e.preventDefault();showDetail(e.target.dataset.wsDetail);}});
    renderReminderStatus();onView('home');checkReminders();setInterval(checkReminders,15000);
    window.addEventListener('focus',checkReminders);document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkReminders();});
  }
  window.WorkdayWorkspace={init,onView,render,applyWidgets,reminderOptions,openExport,runCommand};
})();


