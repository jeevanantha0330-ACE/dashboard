WORKDAY DASHBOARD — LOCALHOST

Start
1. Install Node.js 18 or newer if it is not already installed.
2. Extract the ZIP. Open PowerShell in the extracted Workday-Dashboard folder, where package.json is visible.
3. Run npm start
4. Open http://localhost:3000 in Chrome or Edge. Keep the terminal open.
5. Press Ctrl+C to stop the server. No npm install is required.

Using the dashboard
Home contains the profile menu. Edit the profile and upload a JPEG, PNG, or WebP photo. The gear changes the theme and text size.
Overview places today's schedule first. Select a chart or summary card to inspect and filter its records. Use Configuration to choose overview cards, inventory columns and default reminders.
Server inventory is manually maintained. Choose All fields, Basic, or Capacity and add custom fields as needed. The fields follow the supplied server spreadsheet.
Each section exports its own data using the Export section button. Work log and inventory exports respect the current filters. Schedule exports the selected day. Home has a separate entire-workspace export. Choose CSV, PDF, Word or Excel and enter a file name. Excel uses separate sheets for workspace sections. PDF uses basic text formatting and replaces characters outside its basic character set.

Assistant and voice
Open AI assistant. Type a command or select Mic and allow microphone access. Try “Make a schedule for meeting at 10 am tomorrow”, “Open projects”, “Mark Prepare weekly incident summary as done”, or “Export work log as Excel”. Incomplete or past schedule commands open a draft for review. The built-in assistant handles supported commands and workspace summaries without a model.
Voice recognition depends on browser support and permissions. Some browsers use an online speech service. Microphone access requires localhost or HTTPS.
For optional open-ended answers, install Ollama from https://ollama.com/ and install a local model, for example with ollama run llama3.2. Keep Ollama running. In AI assistant > Local AI settings, enter the installed model name, check the connection and enable Use local model. Questions, recent conversation and a workspace summary are sent to the local Ollama service when enabled. Review model answers for accuracy.

Reminders
Add a time block and select its reminder interval. Enable desktop notifications in Schedule or Configuration and allow browser permission. The bell opens reminder history. Reminders are checked while the dashboard is open. Browser sleep, suspension or closing the page can delay or prevent reminders.

Data
The browser's IndexedDB stores workspace data, with local browser storage as a fallback. Use Home in the same browser profile and at the same localhost address to retain data. Data does not sync between computers. Clearing browser data can remove records. Download a JSON backup from the profile menu's edit dialog. Export the entire workspace for readable documents.
