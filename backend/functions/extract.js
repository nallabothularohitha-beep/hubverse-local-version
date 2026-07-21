const fs = require('fs');

const logContent = fs.readFileSync('/Users/pavan/.gemini/antigravity/brain/18184957-c3af-48ed-b838-63b077db8fd4/.system_generated/tasks/task-468.log', 'utf8');

const failedEmails = [];
for (const line of logContent.split('\n')) {
  if (line.includes('❌ Failed to send to')) {
    const email = line.split('Failed to send to ')[1].split(':')[0];
    failedEmails.push(email);
  }
}

const artifactContent = `
# Unsent Emails (Rate Limit Reached)

The email blast successfully sent ~160 emails before hitting Google's strict SMTP rate limits for standard Gmail accounts. 
The following ${failedEmails.length} emails could not be sent programmatically right now:

\`\`\`text
${failedEmails.join(', ')}
\`\`\`

**Recommendation:** You can copy the comma-separated list above and paste it directly into the **BCC field** of your Gmail to send the rest manually in one go!
`;

fs.writeFileSync('/Users/pavan/.gemini/antigravity/brain/18184957-c3af-48ed-b838-63b077db8fd4/unsent_emails.md', artifactContent);
console.log('Artifact created with ' + failedEmails.length + ' emails.');
