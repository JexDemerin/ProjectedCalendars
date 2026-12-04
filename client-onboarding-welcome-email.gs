/**
 * =====================================================================
 * CLIENT ONBOARDING — WELCOME EMAIL AUTOMATION
 * =====================================================================
 * Sheet: "New Hires 2026" > tab "Client Onboarding Automation"
 * Columns: A Date | B Staff | C Client Name | D Parent/Guardian Email
 *          | E Note | F Send | G Activity Log (added for an audit trail)
 *
 * What this does:
 *   Selecting "Send" in column F fires ONE welcome/onboarding-guide
 *   email (HTML, with a staff contact directory, optional note,
 *   signature image, and attachments), sent FROM whichever staff
 *   member is selected in column B (Lizzie or Jose).
 *
 * IMPORTANT — two-sender setup:
 *   Apps Script can only send email as the Google account that
 *   authorized the running trigger. There's no single script that can
 *   send as both Lizzie and Jose. Instead, there are two entry
 *   functions below — onEditAsLizzie and onEditAsJose — and EACH
 *   PERSON must install their OWN trigger pointing at their OWN
 *   function, authorized under their OWN Google account:
 *
 *     Lizzie: Triggers > + Add Trigger > Function: onEditAsLizzie
 *             > Event source: From spreadsheet > Event type: On edit
 *             > Save > authorize as Lizzie.
 *     Jose:   Same steps, but Function: onEditAsJose, authorized as Jose.
 *
 *   Both triggers fire on every edit, but each checks column B first.
 *   Jose's trigger only sends when Staff is exactly "Jose". Lizzie's
 *   trigger is the default/fallback — it sends for anything that
 *   ISN'T "Jose" (blank, "Lizzie", or a typo all fall to her), so
 *   nothing silently goes unsent. The emails really do come from
 *   lizzie@togetherhomecare.org or jose@togetherhomecare.org depending
 *   on the dropdown, not from a shared/general account.
 *
 * One-time setup (either Lizzie or Jose, or whoever owns the sheet):
 *   1. Extensions > Apps Script, paste this whole file in.
 *   2. Fill in the CONFIG block below (attachment file IDs — company
 *      name, links, staff directory, and signature images are already
 *      filled in).
 *   3. Run setupOnboardingSheet() once (Run menu, pick that function,
 *      then authorize when prompted).
 *   4. Have Lizzie and Jose each add their own trigger as described
 *      above.
 *   5. Reopen the sheet — a "Client Onboarding Automation" menu will
 *      appear. Use it to extend the dropdowns if you add rows beyond
 *      LAST_SETUP_ROW below.
 * =====================================================================
 */

const CONFIG = {
  SHEET_NAME: 'Client Onboarding Automation',
  FIRST_DATA_ROW: 2,
  LAST_SETUP_ROW: 300, // how many rows get dropdowns when setup runs

  COL: {
    DATE: 1,   // A
    STAFF: 2,  // B - dropdown: Lizzie / Jose
    NAME: 3,   // C - Client Name
    EMAIL: 4,  // D - Parent/Guardian Email
    NOTE: 5,   // E - optional note, appears near the bottom of the email if filled in
    SEND: 6,   // F - Send dropdown
    LOG: 7     // G - Activity Log
  },

  COMPANY_NAME: 'Together Homecare',

  // Who can be selected in the Staff dropdown, and how each one's
  // email should be sent: display name (exact, per client request),
  // and their signature image (Drive file ID, embedded inline).
  STAFF_SENDERS: {
    Lizzie: {
      fullName: 'Elizabeth Tuitama',
      signatureImageId: '1TIupePy9jPp0cfJWy0JCyrfSqT63dc4y',
      bookingLink: 'https://calendar.app.google/Gz3a7hVnVbm3ey4f8'
    },
    Jose: {
      fullName: 'Jose Bustos',
      signatureImageId: '1nS0XnOBU9bncZR6-bu5xbgy2yNSR3bER',
      bookingLink: 'https://calendar.app.google/oEwiXGZKqA6unvtDA'
    }
  },

  // Banner image shown at the top of the email. Embedded inline (not
  // linked to the Drive URL directly) so it displays reliably across
  // inboxes regardless of the file's sharing settings.
  BANNER_IMAGE_ID: '1GsbUO4FAlXEwKfJVxm6khU3dxMzvTeri',

  // Deadline = 2 weeks (14 calendar days) from send date. If that lands
  // on a weekend, it shifts to the nearest weekday (Sat -> Fri, Sun ->
  // Mon). If it then lands on a US federal holiday, it moves to the
  // next day.
  DEADLINE_DAYS_OUT: 14,

  // US federal holidays (YYYY-MM-DD), used to bump the deadline forward
  // if it lands on one. Covers 2026-2028 — add 2029's dates before then.
  // (This replaced a CalendarApp.getCalendarById() lookup against the
  // public "Holidays in United States" calendar — that only works if
  // the account has that calendar added to its list, which Workspace
  // accounts on a custom domain often don't, causing a null/crash.)
  US_FEDERAL_HOLIDAYS: [
    '2026-01-01', // New Year's Day
    '2026-01-19', // MLK Day
    '2026-02-16', // Presidents Day
    '2026-05-25', // Memorial Day
    '2026-06-19', // Juneteenth
    '2026-07-03', // Independence Day (observed — July 4 falls on a Saturday)
    '2026-09-07', // Labor Day
    '2026-10-12', // Columbus Day
    '2026-11-11', // Veterans Day
    '2026-11-26', // Thanksgiving
    '2026-12-25', // Christmas

    '2027-01-01', // New Year's Day
    '2027-01-18', // MLK Day
    '2027-02-15', // Presidents Day
    '2027-05-31', // Memorial Day
    '2027-06-18', // Juneteenth (observed — June 19 falls on a Saturday)
    '2027-07-05', // Independence Day (observed — July 4 falls on a Sunday)
    '2027-09-06', // Labor Day
    '2027-10-11', // Columbus Day
    '2027-11-11', // Veterans Day
    '2027-11-25', // Thanksgiving
    '2027-12-24', // Christmas (observed — Dec 25 falls on a Saturday)
    '2027-12-31', // New Year's Day 2028 (observed — Jan 1, 2028 falls on a Saturday)

    '2028-01-17', // MLK Day
    '2028-02-21', // Presidents Day
    '2028-05-29', // Memorial Day
    '2028-06-19', // Juneteenth
    '2028-07-04', // Independence Day
    '2028-09-04', // Labor Day
    '2028-10-09', // Columbus Day
    '2028-11-10', // Veterans Day (observed — Nov 11 falls on a Saturday)
    '2028-11-23', // Thanksgiving
    '2028-12-25'  // Christmas
  ],

  // Google Drive file IDs (open the file in Drive -> ID is the long
  // string in the URL). Add or remove entries as needed — every file
  // listed here gets attached to the welcome email.
  ATTACHMENTS: [
    { label: 'Service flyer', fileId: '15PVlX1OxvT9tBBA6LFwPDuFIANZ2JuOE' },
    { label: 'Family Communication Guidelines', fileId: '1kD4D5e0fSzZEcriIGAfh9mDArXPiylgs' },
    { label: 'Attachment 3', fileId: '14vjTpreo4eokjLqPMOr2nlC0UoyhcdgJ' } // let me know what this one's called
  ],

  // Staff directory shown in the body of the email (separate from
  // STAFF_SENDERS above, which only controls who the email is FROM).
  STAFF_CONTACTS: [
    {
      name: 'Liz Toki',
      title: 'CEO',
      focus: 'General or after-office concerns',
      phone: '(510) 214-2036',
      email: 'liz@togetherhomecare.org'
    },
    {
      name: 'Elizabeth Tuitama',
      title: 'Director of Client Relations / Client Intake Coordinator – GGRC',
      focus: 'Family, caregiver-related, after-hours concerns',
      phone: '(510) 214-3191',
      email: 'lizzie@togetherhomecare.org'
    },
    {
      name: 'Petricia Eli',
      title: 'Client Relations',
      focus: 'Family, caregiver-related, after-hours concerns',
      phone: '',
      email: 'petricia@togetherhomecare.org'
    },
    {
      name: 'Jose Bustos',
      title: 'Client Intake Coordinator – RCEB',
      focus: 'Client intake inquiries',
      phone: '(415) 294-0103',
      email: 'jose@togetherhomecare.org'
    },
    {
      name: 'Paul Dichoza',
      title: 'Lead Support Coordinator',
      focus: 'Office support and general concerns',
      phone: '(510) 214-2933',
      email: 'paul@togetherhomecare.org'
    },
    {
      name: 'Hana Mae Sarail',
      title: 'Scheduler – Alameda County',
      focus: 'Scheduling or shift concerns',
      phone: '(510) 214-3551',
      email: 'hana@togetherhomecare.org'
    },
    {
      name: 'Kim Buenaventura',
      title: 'Scheduler – Contra Costa County',
      focus: 'Scheduling or shift concerns',
      phone: '(510) 214-2094',
      email: 'kim@togetherhomecare.org'
    },
    {
      name: 'Ira Deang',
      title: 'Scheduling Coordinator – GGRC',
      focus: 'Scheduling or shift concerns',
      phone: '(415) 294-0013',
      email: 'ira@togetherhomecare.org'
    },
    {
      name: 'Angelica Orallo',
      title: 'Human Resource Specialist',
      focus: 'General HR concerns, payroll, and recruitment',
      phone: '(510) 214-2739',
      email: 'angelica@togetherhomecare.org'
    },
    {
      name: 'Kristine Dichoza',
      title: 'People and Operations Manager',
      focus: 'Day program operational questions and concerns',
      phone: '(510) 214-6577',
      email: 'kristine@togetherhomecare.org'
    },
    {
      name: 'Angelle Flores',
      title: 'Admin Assistant / Recruitment Coordinator',
      focus: 'Referrals, general admin inquiries, documents manager, recruitment concerns',
      phone: '(415) 294-1081',
      email: 'hello@togetherhomecare.org'
    },
    {
      name: 'Jexter Demerin',
      title: 'Computer Systems Designer / Application Coordinator',
      focus: 'Family portal and app support, service brochures, company announcements',
      phone: '(510) 214-3084',
      email: 'jexter@togetherhomecare.org'
    }
  ],

  // Confidentiality notice under the signature. Kept as separate lines
  // (rather than one paragraph) so the line breaks render exactly as
  // written, not reflowed into a single block.
  CONFIDENTIALITY_NOTICE_LINES: [
    'The content of this email is intended for the person or entity',
    'to which it is addressed only. This email may contain',
    'confidential information. If you are not the person to whom',
    'this message is addressed, be aware that any use, reproduction,',
    'or distribution of this message is strictly prohibited. If you',
    'received this in error, please contact the sender and immediately',
    'delete this email and any attachments.'
  ]
};

// =====================================================================
// SETUP
// =====================================================================

function setupOnboardingSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(CONFIG.SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(CONFIG.SHEET_NAME);

  const headers = ['Date', 'Staff', 'Client Name', 'Parent/Guardian Email', 'Note', 'Send', 'Activity Log'];
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
  sheet.setFrozenRows(1);

  applyStaffDropdown_(sheet);
  applySendDropdown_(sheet);

  sheet.getRange(CONFIG.FIRST_DATA_ROW, CONFIG.COL.DATE, CONFIG.LAST_SETUP_ROW - 1, 1)
    .setNumberFormat('MM/dd/yyyy');

  SpreadsheetApp.getUi().alert(
    'Onboarding tab is set up. Now have Lizzie and Jose each add their own installable "On edit" trigger — see the comment block at the top of the script.'
  );
}

function applyStaffDropdown_(sheet) {
  const staffNames = Object.keys(CONFIG.STAFF_SENDERS); // ['Lizzie', 'Jose']
  const rule = SpreadsheetApp.newDataValidation()
    .requireValueInList(['', ...staffNames], true)
    .setAllowInvalid(false)
    .build();
  sheet.getRange(CONFIG.FIRST_DATA_ROW, CONFIG.COL.STAFF, CONFIG.LAST_SETUP_ROW - 1, 1).setDataValidation(rule);
}

function applySendDropdown_(sheet) {
  const rule = SpreadsheetApp.newDataValidation()
    .requireValueInList(['', 'Send'], true)
    .setAllowInvalid(false)
    .build();
  sheet.getRange(CONFIG.FIRST_DATA_ROW, CONFIG.COL.SEND, CONFIG.LAST_SETUP_ROW - 1, 1).setDataValidation(rule);
}

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Client Onboarding Automation')
    .addItem('Setup / extend dropdowns', 'setupOnboardingSheet')
    .addToUi();
}

// =====================================================================
// INSTALLABLE ON-EDIT TRIGGERS
// Lizzie installs a trigger pointing at onEditAsLizzie (under her own
// account); Jose installs one pointing at onEditAsJose (under his).
// See the setup instructions in the header comment.
// =====================================================================

function onEditAsLizzie(e) {
  handleOnboardingEdit_(e, 'Lizzie');
}

function onEditAsJose(e) {
  handleOnboardingEdit_(e, 'Jose');
}

// Jose only sends when Staff is exactly "Jose". Lizzie is the default —
// her trigger sends for anything that ISN'T "Jose" (including blank,
// "Lizzie", or a typo), so nothing falls through unsent.
function isThisSenderResponsible_(rowStaff, staffKey) {
  if (staffKey === 'Jose') return rowStaff === 'Jose';
  return rowStaff !== 'Jose';
}

function handleOnboardingEdit_(e, staffKey) {
  let sheet, row;
  try {
    sheet = e.range.getSheet();
    if (sheet.getName() !== CONFIG.SHEET_NAME) return;

    row = e.range.getRow();
    const col = e.range.getColumn();
    if (row < CONFIG.FIRST_DATA_ROW) return;
    if (col !== CONFIG.COL.SEND) return;
    if (e.value !== 'Send') return;

    const rowStaff = sheet.getRange(row, CONFIG.COL.STAFF).getValue();
    if (!isThisSenderResponsible_(rowStaff, staffKey)) return; // not this account's row to send

    const { name, email } = getRowData_(sheet, row);
    const missing = [];
    if (!name) missing.push('Name');
    if (!email) missing.push('Email');
    if (missing.length > 0) {
      e.range.setValue(''); // reset so re-selecting Send after fixing the row will fire again
      logActivity_(sheet, row, `Not sent — missing ${missing.join(' and ')}`);
      return;
    }

    if (!CONFIG.STAFF_SENDERS[staffKey].bookingLink) {
      e.range.setValue('');
      logActivity_(sheet, row, `Not sent — no booking link configured yet for ${staffKey}`);
      return;
    }

    sendWelcomeEmail_(sheet, row, staffKey);
    logActivity_(sheet, row, `Welcome email sent by ${staffKey}`);
  } catch (err) {
    // Catches ANYTHING unexpected, not just failures inside sendWelcomeEmail_ —
    // so a bad Drive file ID, calendar access issue, etc. still gets logged
    // instead of failing invisibly.
    try {
      if (sheet && row) {
        e.range.setValue('');
        logActivity_(sheet, row, `Welcome email FAILED (${staffKey}) — ${err.message}`);
      }
    } catch (loggingErr) {
      // If we can't even write to the log, check Executions in the Apps
      // Script editor (left sidebar, clock-with-checkmark icon) for the raw error.
    }
  }
}

function logActivity_(sheet, row, message) {
  const cell = sheet.getRange(row, CONFIG.COL.LOG);
  const timestamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'MM/dd/yyyy h:mm a');
  const existing = cell.getValue();
  const entry = `${timestamp} — ${message}`;
  cell.setValue(existing ? `${entry}\n${existing}` : entry); // newest on top
}

function getRowData_(sheet, row) {
  return {
    name: sheet.getRange(row, CONFIG.COL.NAME).getValue(),
    email: sheet.getRange(row, CONFIG.COL.EMAIL).getValue(),
    note: sheet.getRange(row, CONFIG.COL.NOTE).getValue()
  };
}

function getAttachments_() {
  return CONFIG.ATTACHMENTS
    .filter(a => a.fileId)
    .map(a => {
      try {
        return DriveApp.getFileById(a.fileId).getBlob();
      } catch (err) {
        throw new Error(`Attachment "${a.label}" (ID ${a.fileId}) — ${err.message}`);
      }
    });
}

function getBannerInlineImage_() {
  if (!CONFIG.BANNER_IMAGE_ID) return {};
  try {
    return { banner: DriveApp.getFileById(CONFIG.BANNER_IMAGE_ID).getBlob() };
  } catch (err) {
    throw new Error(`Banner image (ID ${CONFIG.BANNER_IMAGE_ID}) — ${err.message}`);
  }
}

function getSignatureInlineImage_(staffKey) {
  const sender = CONFIG.STAFF_SENDERS[staffKey];
  if (!sender || !sender.signatureImageId) return {};
  try {
    return { signature: DriveApp.getFileById(sender.signatureImageId).getBlob() };
  } catch (err) {
    throw new Error(`Signature image for ${staffKey} (ID ${sender.signatureImageId}) — ${err.message}`);
  }
}

function firstName_(fullName) {
  if (!fullName) return 'there';
  return String(fullName).trim().split(' ')[0];
}

function escapeHtml_(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// Shifts a weekend date to the nearest weekday: Saturday -> Friday, Sunday -> Monday.
function nearestWeekday_(date) {
  const result = new Date(date);
  const day = result.getDay(); // 0 = Sun, 6 = Sat
  if (day === 6) result.setDate(result.getDate() - 1); // Sat -> Fri
  if (day === 0) result.setDate(result.getDate() + 1); // Sun -> Mon
  return result;
}

function isFederalHoliday_(date) {
  const iso = Utilities.formatDate(date, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  return CONFIG.US_FEDERAL_HOLIDAYS.includes(iso);
}

// One week out, adjusted to the nearest weekday if it lands on a
// weekend, then bumped forward a day at a time if it lands on a
// federal holiday (re-checking the weekend rule after each bump).
function computeDeadline_(startDate) {
  let date = new Date(startDate);
  date.setDate(date.getDate() + CONFIG.DEADLINE_DAYS_OUT);
  date = nearestWeekday_(date);

  let guard = 0;
  while (isFederalHoliday_(date) && guard < 10) {
    date.setDate(date.getDate() + 1);
    date = nearestWeekday_(date);
    guard++;
  }
  return date;
}

// =====================================================================
// STAFF DIRECTORY (HTML) — shown in the body, lists everyone
// =====================================================================

function buildStaffContactsHtml_() {
  const rows = CONFIG.STAFF_CONTACTS.map(c => {
    const phoneCell = c.phone
      ? `<a href="tel:${c.phone.replace(/[^\d+]/g, '')}" style="color:#2b6cb0;text-decoration:none;">${c.phone}</a>`
      : '—';
    const emailCell = c.email
      ? `<a href="mailto:${c.email}" style="color:#2b6cb0;text-decoration:none;">${c.email}</a>`
      : '—';
    return `
      <tr>
        <td style="padding:8px;border-bottom:1px solid #eee;font-weight:bold;">${c.name}</td>
        <td style="padding:8px;border-bottom:1px solid #eee;">${c.title}</td>
        <td style="padding:8px;border-bottom:1px solid #eee;">${c.focus}</td>
        <td style="padding:8px;border-bottom:1px solid #eee;white-space:nowrap;">${phoneCell}</td>
        <td style="padding:8px;border-bottom:1px solid #eee;">${emailCell}</td>
      </tr>`;
  }).join('');

  return `
    <table style="width:100%;border-collapse:collapse;font-family:Arial,sans-serif;font-size:13px;color:#222;">
      <thead>
        <tr style="background:#f4f4f4;text-align:left;">
          <th style="padding:8px;border-bottom:2px solid #ddd;">Name</th>
          <th style="padding:8px;border-bottom:2px solid #ddd;">Role</th>
          <th style="padding:8px;border-bottom:2px solid #ddd;">Contact For</th>
          <th style="padding:8px;border-bottom:2px solid #ddd;">Phone</th>
          <th style="padding:8px;border-bottom:2px solid #ddd;">Email</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>`;
}

// =====================================================================
// WELCOME EMAIL
// =====================================================================

function sendWelcomeEmail_(sheet, row, staffKey) {
  const { name, email, note } = getRowData_(sheet, row);
  const sender = CONFIG.STAFF_SENDERS[staffKey];

  const deadline = computeDeadline_(new Date());
  const deadlineText = Utilities.formatDate(deadline, Session.getScriptTimeZone(), 'EEEE, MMMM d, yyyy');

  const subject = `Welcome to ${CONFIG.COMPANY_NAME} — Your Onboarding Guide`;

  const bannerHtml = CONFIG.BANNER_IMAGE_ID
    ? `<img src="cid:banner" alt="${CONFIG.COMPANY_NAME}" style="width:100%;max-width:600px;display:block;margin-bottom:16px;">`
    : '';

  const noteHtml = note
    ? `<div style="background-color:#fff9db;border:1px solid #f0e2a4;border-radius:6px;padding:12px 16px;margin:16px 0;">
         <strong>Note:</strong> ${escapeHtml_(note).replace(/\n/g, '<br>')}
       </div>`
    : '';

  const confidentialityHtml = CONFIG.CONFIDENTIALITY_NOTICE_LINES.join('<br>');

  const signatureHtml = sender.signatureImageId
    ? `<img src="cid:signature" alt="${sender.fullName}" style="max-width:300px;display:block;margin:4px 0 16px;">`
    : `<p style="margin:4px 0 16px;">${sender.fullName}</p>`;

  const htmlBody = `
    <div style="font-family:Arial,sans-serif;font-size:14px;color:#222;line-height:1.5;">
      ${bannerHtml}
      <p>Hi ${firstName_(name)},</p>

      <p>Welcome to ${CONFIG.COMPANY_NAME}! Thank you for choosing and trusting us to support your family.
      We provide Respite and Personal Assistance services. Here's what to expect as we get you started:</p>

      <p><strong>1. Intake Call</strong><br>
      Let's schedule a short call to learn more about your care needs. Please book a time by
      <strong>${deadlineText}</strong>.</p>

      <p style="text-align:left;margin:16px 0;">
        <a href="${sender.bookingLink}"
           style="display:inline-block;background-color:#f9c5dd;color:#7a1f4b;text-decoration:none;
                  font-weight:bold;font-size:15px;padding:12px 28px;border-radius:6px;">
          Book Your Intake Call →
        </a>
      </p>

      <p style="font-size:13px;color:#555555;">
      If that timeframe doesn't work for you, just let us know your availability and we'll find a time that fits.</p>

      <p><strong>2. Care Plan</strong><br>
      We'll build your personalized care plan using the Regional Center assessment and what we learn on the intake call.</p>

      <p><strong>3. Caregiver Matching</strong><br>
      We'll match you with a caregiver based on your schedule, preferences, and care needs.</p>

      <p><strong>4. Scheduling</strong><br>
      Once everything's set, care services begin as scheduled, with ongoing check-ins to make sure things are going well.</p>

      ${noteHtml}

      <p>Please see our staff directory below and reach out accordingly if you need any assistance.
      Additionally, you may refer to the attached flyer for more about our services.</p>

      ${buildStaffContactsHtml_()}

      <p style="margin-top:20px;">Best Regards,</p>
      ${signatureHtml}
      <p style="color:#999999;font-style:italic;font-size:12px;line-height:1.5;margin:0;">${confidentialityHtml}</p>
    </div>`;

  const noteBlockPlain = note ? `\nNote: ${note}\n` : '';
  const confidentialityPlain = CONFIG.CONFIDENTIALITY_NOTICE_LINES.join('\n');

  const plainBody =
`Hi ${firstName_(name)},

Welcome to ${CONFIG.COMPANY_NAME}! Thank you for choosing and trusting us to support your family.

Next step: book your intake call by ${deadlineText}.

>>> BOOK YOUR INTAKE CALL: ${sender.bookingLink} <<<

If that timeframe doesn't work, just let us know your availability.

After that, we'll build your care plan, match you with a caregiver, and confirm your schedule.
${noteBlockPlain}
Please see our staff directory in the HTML version of this email and reach out accordingly if you need any assistance. Additionally, you may refer to the attached flyer for more about our services.

Best Regards,
${sender.fullName}

${confidentialityPlain}`;

  GmailApp.sendEmail(email, subject, plainBody, {
    htmlBody: htmlBody,
    name: sender.fullName,
    attachments: getAttachments_(),
    inlineImages: Object.assign({}, getBannerInlineImage_(), getSignatureInlineImage_(staffKey))
  });
}

// Run this (Run button) to email ONLY the staff directory table to yourself as a preview.
// It doesn't touch the sheet and sends nothing to families.
function previewStaffDirectory() {
  const me = Session.getActiveUser().getEmail();
  MailApp.sendEmail({
    to: me,
    subject: 'Preview: welcome email staff directory',
    htmlBody: '<p>This is how the staff directory will look in the welcome email:</p>' + buildStaffContactsHtml_()
  });
  Logger.log('Sent the directory preview to ' + me);
}
