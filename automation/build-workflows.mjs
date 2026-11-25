// Generates the n8n workflow files in this folder. Run: node automation/build-workflows.mjs
// Import the .json files in n8n (Workflows → Import from file), pick your credentials, then Publish.
// Same pattern as Linden Studio: the website writes each email, n8n fetches, sends with Gmail and confirms.
import { writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

const SITE = 'https://thistle-and-co.peaceomachunyiejiga.workers.dev';
const OWNER_EMAIL = 'peaceomachunyiejiga@gmail.com'; // where n8n error alerts go
const ITEM = "$('Split out items').item.json";

const node = (name, type, typeVersion, parameters, position) => ({ id: randomUUID(), name, type, typeVersion, position, parameters });
const auth = { authentication: 'genericCredentialType', genericAuthType: 'httpHeaderAuth' };
const link = (...names) => names.slice(1).reduce((c, to, i) => ((c[names[i]] ??= { main: [[]] }), c[names[i]].main[0].push({ node: to, type: 'main', index: 0 }), c), {});
const settings = { executionOrder: 'v1', timezone: 'Europe/London', saveManualExecutions: true, callerPolicy: 'workflowsFromSameOwner' };
const note = (text, position, height = 300) => node('Notes', 'n8n-nodes-base.stickyNote', 1, { content: text, height, width: 420 }, position);
const write = (file, wf) => { writeFileSync(new URL(`./${file}`, import.meta.url), JSON.stringify({ ...wf, settings, pinData: {}, active: false }, null, 2)); console.log('wrote automation/' + file); };

/* 1. Lead emails: every minute */
{
  const trigger = node('Every minute', 'n8n-nodes-base.scheduleTrigger', 1.2, { rule: { interval: [{ field: 'minutes', minutesInterval: 1 }] } }, [0, 300]);
  const get = node('Get new leads', 'n8n-nodes-base.httpRequest', 4.2, { url: `${SITE}/api/automation/events`, ...auth, options: { timeout: 20000 } }, [220, 300]);
  const split = node('Split out items', 'n8n-nodes-base.splitOut', 1, { fieldToSplitOut: 'items', options: {} }, [440, 300]);
  const gmail = node('Email the owner', 'n8n-nodes-base.gmail', 2.1, {
    sendTo: `={{ ${ITEM}.to }}`,
    subject: `={{ ${ITEM}.email.subject }}`,
    emailType: 'html',
    message: `={{ ${ITEM}.email.html }}`,
    options: { appendAttribution: false, senderName: 'Thistle & Co. assistant', replyTo: `={{ ${ITEM}.replyTo }}` },
  }, [660, 300]);
  const ack = node('Mark as sent', 'n8n-nodes-base.httpRequest', 4.2, {
    method: 'POST', url: `${SITE}/api/automation/events/ack`, ...auth,
    sendBody: true, specifyBody: 'json', jsonBody: `={{ JSON.stringify({ ids: [${ITEM}.id] }) }}`, options: { timeout: 20000 },
  }, [880, 300]);
  const notes = note('## Thistle & Co.: lead emails\nEvery minute, asks the website for new leads (chat hand-offs and booking requests). For each one it:\n1. emails you (the website writes the email; replying goes straight to the visitor)\n2. tells the website it was sent, so nobody is emailed twice\n\nCredentials: **Header Auth** named "Thistle automation key" (Name `Authorization`, Value `Bearer <AUTOMATION_API_KEY from PRIVATE-secrets.txt>`) and your Gmail account.', [-40, 20], 260);
  write('thistle-lead-emails.json', {
    name: 'Thistle & Co. · Lead emails',
    nodes: [notes, trigger, get, split, gmail, ack],
    connections: link(trigger.name, get.name, split.name, gmail.name, ack.name),
  });
}

/* 2. Weekly summary: Mondays 8am */
{
  const trigger = node('Monday 8am', 'n8n-nodes-base.scheduleTrigger', 1.2, { rule: { interval: [{ field: 'weeks', weeksInterval: 1, triggerAtDay: [1], triggerAtHour: 8 }] } }, [0, 300]);
  const get = node('Get the week', 'n8n-nodes-base.httpRequest', 4.2, { url: `${SITE}/api/automation/summary?business=thistle`, ...auth, options: { timeout: 30000 } }, [220, 300]);
  const gmail = node('Email the summary', 'n8n-nodes-base.gmail', 2.1, {
    sendTo: '={{ $json.to }}', subject: '={{ $json.email.subject }}', emailType: 'html', message: '={{ $json.email.html }}',
    options: { appendAttribution: false, senderName: 'Thistle & Co. assistant' },
  }, [440, 300]);
  const notes = note('## Thistle & Co.: Monday summary\nEvery Monday at 8am (UK time), emails you the last 7 days: conversations, how many the assistant answered, the most asked topics, questions that still need an answer, and new leads.', [-40, 40], 200);
  write('thistle-weekly-summary.json', {
    name: 'Thistle & Co. · Monday summary',
    nodes: [notes, trigger, get, gmail],
    connections: link(trigger.name, get.name, gmail.name),
  });
}

/* 3. Error alerts: if either workflow fails */
{
  const trigger = node('When a workflow fails', 'n8n-nodes-base.errorTrigger', 1, {}, [0, 300]);
  const gmail = node('Email me', 'n8n-nodes-base.gmail', 2.1, {
    sendTo: OWNER_EMAIL,
    subject: '=n8n: "{{ $json.workflow.name }}" failed',
    emailType: 'text',
    message: '=The workflow "{{ $json.workflow.name }}" failed at {{ $json.execution.lastNodeExecuted }}.\n\nError: {{ $json.execution.error.message }}\n\nOpen it: {{ $json.execution.url }}',
    options: { appendAttribution: false, senderName: 'n8n' },
  }, [220, 300]);
  write('thistle-error-alerts.json', { name: 'Thistle & Co. · Error alerts', nodes: [trigger, gmail], connections: link(trigger.name, gmail.name) });
}
