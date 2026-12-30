(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const read = (key, fallback) => { try { return localStorage.getItem(key) || fallback; } catch { return fallback; } };
  const write = (key, value) => { try { localStorage.setItem(key, value); } catch { /* Storage may be disabled. */ } };

  function init({ getState, go, logForm, exportDialog, voiceStart, eventOccurs, localDate, runCommand }) {
    const panel = $('#assistantPanel'), toggle = $('#assistantToggle'), messages = $('#assistantMessages');
    const enabled = $('#modelEnabled'), model = $('#modelName'), status = $('#modelStatus');
    const history = [];
    enabled.checked = read('workday-model-enabled', 'false') === 'true';
    model.value = read('workday-model-name', 'llama3.2');
    enabled.addEventListener('change', () => write('workday-model-enabled', String(enabled.checked)));
    model.addEventListener('change', () => write('workday-model-name', model.value.trim()));

    function addMessage(text, who = 'assistant') {
      history.push({ role: who, content: String(text).slice(0, 2000) });
      if (history.length > 12) history.shift();
      const message = document.createElement('div');
      message.className = `assistant-message ${who}`;
      message.textContent = text;
      messages.append(message);
      messages.scrollTop = messages.scrollHeight;
    }
    function open(value) {
      panel.hidden = !value;
      toggle.setAttribute('aria-expanded', String(value));
      if (value) { $('#assistantInput').focus(); messages.scrollTop = messages.scrollHeight; }
      else toggle.focus();
    }
    toggle.addEventListener('click', () => open(panel.hidden));
    $('#assistantClose').addEventListener('click', () => open(false));
    document.addEventListener('keydown', event => { if (event.key === 'Escape' && !panel.hidden) open(false); });
    $('#voiceButton').addEventListener('click', () => voiceStart(ask));
    $('#modelCheck').addEventListener('click', async () => {
      status.textContent = 'Checking local model service…';
      try {
        const response = await fetch('/api/assistant/status');
        const data = await response.json();
        if (!data.connected) { status.textContent = 'Ollama is unavailable. Start it and try again.'; return; }
        $('#modelList').replaceChildren(...data.models.map(name => {
          const option = document.createElement('option');
          option.value = name;
          return option;
        }));
        status.textContent = data.models.length ? `Connected. Installed models: ${data.models.join(', ')}` : 'Connected. Install a local model first.';
      } catch { status.textContent = 'Could not check the local model service.'; }
    });

    function datesFor(question) {
      const today = localDate(), now = new Date();
      if (/today|daily/.test(question)) return { label: 'today', from: today, to: today };
      if (/month/.test(question)) return { label: 'this month', from: today.slice(0, 7) + '-01', to: today.slice(0, 7) + '-31' };
      if (/week|7 days/.test(question)) { now.setDate(now.getDate() - 6); return { label: 'the last 7 days', from: localDate(now), to: today }; }
      return { label: 'all time', from: '', to: '9999-12-31' };
    }
    function localAnswer(question) {
      const q = question.toLowerCase(), state = getState(), today = localDate();
      if (/\b(open|show|go to|navigate)\b/.test(q) && !/\b(today|tomorrow|this|progress|summary|status)\b/.test(q)) {
        const destinations = [['log columns', 'columns'], ['work log', 'worklog'], ['projects', 'projects'], ['schedule', 'schedule'], ['profile', 'profile'], ['overview', 'overview'], ['dashboard', 'overview']];
        const dest = destinations.find(([label]) => q.includes(label));
        if (dest) { go(dest[1]); return `Opened ${dest[0]}.`; }
      }
      if (/\b(export|download)\b/.test(q)) { exportDialog(); return 'The export dialog is open. Choose a date range and filename.'; }
      if (/^(add|log|record)\b/.test(q)) {
        const activity = question.replace(/^(add|log|record)\s+(a\s+)?(work\s+)?(activity|entry)?\s*/i, '').trim();
        const nature = ['VMware', 'Cloud', 'Server', 'Email / IT support', 'IT support', 'Network', 'Security'].find(n => q.includes(n.toLowerCase())) || 'IT support';
        logForm({ date: today, activity, nature, project: '', priority: /urgent|high priority/.test(q) ? 'High' : /low priority/.test(q) ? 'Low' : 'Medium', status: 'Planned', start: new Date().toTimeString().slice(0, 5), duration: 0.5, notes: '' });
        return 'I opened a draft activity. Review its fields and save it when ready.';
      }
      if (/schedule|calendar|time block/.test(q)) {
        const day = new Date(); if (/tomorrow/.test(q)) day.setDate(day.getDate() + 1);
        const key = localDate(day), events = state.events.filter(e => eventOccurs(e, key)).sort((a, b) => a.time.localeCompare(b.time));
        return events.length ? `Schedule for ${key}\n${events.map(e => `${e.time} · ${e.title}`).join('\n')}` : `No time blocks are scheduled for ${key}.`;
      }
      if (/project|progress/.test(q)) {
        return state.projects.length ? `Project progress\n${state.projects.map(p => `${p.name}: ${p.progress}% · ${p.status}`).join('\n')}` : 'No projects have been added yet.';
      }
      const range = datesFor(q), logs = state.logs.filter(x => x.date >= range.from && x.date <= range.to);
      if (/priority|urgent|high priority|open tasks/.test(q)) {
        const openItems = logs.filter(x => x.status !== 'Done' && (!/high|urgent/.test(q) || x.priority === 'High'));
        return openItems.length ? `Open items ${range.label}\n${openItems.slice(0, 10).map(x => `${x.priority} · ${x.activity} (${x.status})`).join('\n')}` : `No matching open items ${range.label}.`;
      }
      if (/hours|time spent|nature|breakdown|category/.test(q)) {
        const groups = {}; logs.forEach(x => { const n = x.nature || 'Other'; groups[n] = (groups[n] || 0) + (+x.duration || 0); });
        const total = Object.values(groups).reduce((a, b) => a + b, 0);
        return `${Number(total.toFixed(2))} hours ${range.label}.` + (total ? '\n' + Object.entries(groups).sort((a, b) => b[1] - a[1]).map(([n, h]) => `${n}: ${Number(h.toFixed(2))}h`).join('\n') : '');
      }
      if (/summary|summarize|summarise|overview|work log|completed|tasks|activity/.test(q)) {
        const done = logs.filter(x => x.status === 'Done').length, total = logs.reduce((n, x) => n + (+x.duration || 0), 0);
        return `${range.label[0].toUpperCase() + range.label.slice(1)}: ${logs.length} activities, ${done} completed, ${Number(total.toFixed(2))} hours logged.\n` + (logs.length ? `Recent work: ${[...logs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5).map(x => x.activity).join('; ')}.` : 'No matching activities yet.');
      }
      return 'I can summarize work, list priorities, show project progress or schedules, open a page, and draft an activity. Try “Summarize this week” or “Open projects”.';
    }
    function context() {
      const s = getState();
      const short = value => String(value || '').slice(0, 160);
      const logs = [...s.logs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 80).map(x => ({ date: x.date, activity: short(x.activity), nature: short(x.nature), project: short(x.project), priority: x.priority, status: x.status, duration: x.duration, notes: String(x.notes || '').slice(0, 250) }));
      const data = { today: localDate(), totalLogCount: s.logs.length, recentLogs: logs, projects: s.projects.slice(0, 80).map(x => ({ name: short(x.name), progress: x.progress, status: x.status, due: x.due })), schedule: s.events.slice(0, 80).map(x => ({ date: x.date, time: x.time, title: short(x.title), repeat: x.repeat })) };
      while (JSON.stringify(data).length > 65000 && data.recentLogs.length) data.recentLogs.pop();
      return JSON.stringify(data);
    }
    let busy = false;
    async function ask(question) {
      question = question.trim().slice(0, 2000);
      if (!question || busy) return;
      const prior = history.slice(-6);
      addMessage(question, 'user');
      const actionResult = runCommand(question);
      if (actionResult !== null) { addMessage(actionResult); return; }
      // Navigation and draft commands always use the dashboard's own controls.
      const command = /^(open|show|go to|navigate|add|log|record|export|download)\b/i.test(question);
      if (!enabled.checked || command) { addMessage(localAnswer(question)); return; }
      busy = true;
      $('#assistantSend').disabled = true;
      status.textContent = 'Waiting for the local model…';
      try {
        const response = await fetch('/api/assistant', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model: model.value.trim(), question, context: context(), history: prior }) });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Local model unavailable.');
        addMessage(data.answer);
        status.textContent = 'Local model answered.';
      } catch (error) {
        addMessage(`${error.message} Showing the dashboard summary instead.\n\n${localAnswer(question)}`);
        status.textContent = 'Check the local model connection.';
      } finally { busy = false; $('#assistantSend').disabled = false; }
    }
    $('#assistantForm').addEventListener('submit', event => {
      event.preventDefault();
      const input = $('#assistantInput'), value = input.value;
      if (!value.trim() || busy) return;
      input.value = '';
      ask(value);
    });
    $('#assistantSuggestions').addEventListener('click', event => {
      const button = event.target.closest('[data-question]');
      if (button) ask(button.dataset.question);
    });
    addMessage('Hi. Ask about your work, projects, priorities, or schedule. You can also say “Open work log” or “Add activity …”.');
  }
  window.WorkdayAssistant = { init };
})();
