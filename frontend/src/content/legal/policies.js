/**
 * SmartLearn LMS - Policy texts
 *
 * Written to match how the platform actually works (two-step refunds to the
 * SmartLearn wallet, 90/10 instructor split, signed and watermarked video,
 * admin-configured AI providers, email codes, etc.). If you change a feature,
 * update the matching section here and bump siteInfo.effectiveDate.
 *
 * Block types: 'paragraph string' | { list: [...] } | { note: '...' }
 * Inline: **bold** and [label](/path) or [label](mailto:...)
 *
 * This is a well-structured starting point, not legal advice. Have it
 * reviewed by a lawyer familiar with Bangladeshi law before launch.
 */
import site from './siteInfo';

const S = site.productName;
const mail = `[${site.supportEmail}](mailto:${site.supportEmail})`;
const privacyMail = `[${site.privacyEmail}](mailto:${site.privacyEmail})`;

/* ───────────────────────────── TERMS OF USE ───────────────────────────── */
const terms = {
  slug: 'terms',
  path: '/terms',
  title: 'Terms of Use',
  audience: 'Everyone',
  summary: `The agreement between you and ${S} for using the website, courses, AI tools and payments.`,
  keyPoints: [
    `You must be at least ${site.minimumAge}; under-18s need a parent or guardian’s permission.`,
    'Keep your account to yourself — one person, one account.',
    'Buying a course gives you a personal licence to study it, not ownership of the material.',
    'Downloading, recording or sharing lecture videos is not allowed; videos carry your details as a watermark.',
    'AI answers and AI grades can be wrong — check them, and instructors have the final say on grades.',
    'Refunds follow the [Refund & Withdrawal Policy](/refund-policy).',
  ],
  sections: [
    {
      id: 'agreement',
      title: 'About these terms',
      blocks: [
        `These Terms of Use (“Terms”) are an agreement between you and ${site.legalEntity} (“${S}”, “we”, “us”) and apply whenever you visit the website, create an account, take or teach a course, use the AI features or make a payment.`,
        `By creating an account or using ${S} you accept these Terms, our [Privacy Policy](/privacy), the [Refund & Withdrawal Policy](/refund-policy) and the [Academic Integrity & Acceptable Use Policy](/academic-integrity). Instructors also accept the [Instructor Agreement](/instructor-agreement). If you do not agree, please do not use the platform.`,
      ],
    },
    {
      id: 'eligibility',
      title: 'Who can use SmartLearn',
      blocks: [
        `You must be at least **${site.minimumAge} years old**. If you are under 18, a parent or legal guardian must agree to these Terms for you and supervise your use, including any purchases.`,
        'Organisations that enrol staff or students (for example through an enterprise enquiry) are responsible for making sure their users follow these Terms.',
      ],
    },
    {
      id: 'accounts',
      title: 'Your account',
      blocks: [
        'To sign up you give your name and email address, choose a password of at least 8 characters with a letter and a number, and confirm the email with a 6-digit code. A mobile number and, for instructors, an area of expertise are optional.',
        { list: [
          'Give accurate information and keep it up to date in your profile.',
          'Keep your password secret. Accounts are personal — do not share, sell or transfer yours.',
          'You are responsible for activity on your account. Tell us straight away at ' + mail + ' if you think someone else has used it.',
          'After repeated failed sign-in attempts an account is locked for a short time to protect it.',
        ] },
        'We may suspend or close an account that breaks these Terms, puts other users at risk, or is used for fraud. Where reasonable we will tell you why and give you a chance to respond.',
      ],
    },
    {
      id: 'courses',
      title: 'Courses, certificates and access',
      blocks: [
        `When you enrol in a free course or buy a paid one, ${S} grants you a **personal, non-exclusive, non-transferable licence** to view that course for your own learning, for as long as the course stays available on the platform and your account is in good standing.`,
        { list: [
          'Some lectures are released on a schedule or are available only for a set period; those dates are shown on the course.',
          'Instructors may update, reorganise or retire course content. If a paid course is withdrawn entirely we will help you find a fair solution, such as a replacement course or wallet credit.',
          'Certificates confirm that you completed the course requirements on SmartLearn. They are not a government-recognised degree unless the course page clearly says otherwise.',
          'Each certificate has a public verification page so employers can check it; it shows your name, the course and the issue date.',
        ] },
      ],
    },
    {
      id: 'payments',
      title: 'Prices and payments',
      blocks: [
        'Course prices are shown on each course page. Payments are processed by **shurjoPay** (bKash, Nagad, cards, net banking and others) or from your SmartLearn wallet balance. When you pay through shurjoPay the price is charged in Bangladeshi Taka at the exchange rate shown on the checkout button.',
        { list: [
          'We never see or store your full card number or mobile-wallet PIN — those are handled by shurjoPay and your bank or wallet provider.',
          'A payment may need a short review by our team before your enrolment is activated. You will get an email when it is confirmed or if there is a problem.',
          'If the amount the gateway reports does not match your order, the order is held and you will be asked to contact support with your transaction ID.',
          'Taxes or fees charged by your bank or wallet provider are your responsibility.',
        ] },
        'Refunds and course withdrawals are covered by the [Refund & Withdrawal Policy](/refund-policy).',
      ],
    },
    {
      id: 'content-protection',
      title: 'Protecting course content',
      blocks: [
        'Course videos, documents, quizzes and other materials belong to their instructors or to us and are protected by copyright. To protect them:',
        { list: [
          'Videos stream through short-lived, signed links tied to your account and connection, and may display a watermark with your name or email.',
          'Lesson documents open through signed links that expire.',
          '**You must not** download, screen-record, photograph, re-upload, resell, share your login for, or otherwise copy course materials, or try to get around these protections.',
        ] },
        'We keep access logs for protected media. Breaking these rules can lead to loss of access without a refund and, where appropriate, legal action by the content owner.',
      ],
    },
    {
      id: 'user-content',
      title: 'Content you post',
      blocks: [
        'You keep ownership of what you submit — discussion posts, assignment answers, profile details, and for instructors, course material. You give us a licence to host, store, display and process it as needed to run the platform (for example to show your post to classmates, grade your assignment or check it for plagiarism).',
        'You are responsible for what you post. It must follow the [Academic Integrity & Acceptable Use Policy](/academic-integrity). We may remove content that breaks our policies or the law.',
      ],
    },
    {
      id: 'ai',
      title: 'AI features',
      blocks: [
        `${S} includes AI tools such as a course tutor, quiz generation, summaries, study plans, essay feedback and plagiarism checks. These are powered by third-party AI providers selected by our administrators (for example Google Gemini, OpenAI or Anthropic).`,
        { list: [
          'AI output can be incomplete or wrong. Use it as a study aid and check important facts against the course material.',
          'AI-suggested grades are reviewed by instructors, who make the final decision.',
          'Do not enter passwords, payment details or sensitive personal information into AI chats.',
          'How your prompts are processed is explained in the [Privacy Policy](/privacy#ai).',
        ] },
      ],
    },
    {
      id: 'availability',
      title: 'Service availability and changes',
      blocks: [
        `We work to keep ${S} running smoothly but cannot promise it will always be available or error-free. We may pause the service for maintenance, add or remove features, or change how features work.`,
        'If we change these Terms in a meaningful way we will update the effective date and let you know by email or a notice on the site before the change applies. Continuing to use the platform after that means you accept the new Terms.',
      ],
    },
    {
      id: 'liability',
      title: 'Disclaimers and limitation of liability',
      blocks: [
        'Courses are for education. We do not guarantee any particular result, job, grade or income from taking or teaching a course. Instructors are responsible for the accuracy of their own course content.',
        `To the extent allowed by law, ${S} is not liable for indirect or consequential losses (such as lost profits or data), and our total liability to you for any claim is limited to the amount you paid us in the 12 months before the claim. Nothing in these Terms limits liability that cannot legally be limited.`,
      ],
    },
    {
      id: 'termination',
      title: 'Closing your account',
      blocks: [
        `You can stop using ${S} at any time and ask us to close your account by emailing ${mail}. Unused wallet credit and pending refunds are handled as described in the [Refund & Withdrawal Policy](/refund-policy).`,
        'If we close an account for a serious breach of these Terms, access to purchased courses ends. Sections that by their nature should continue (such as content ownership, disclaimers and liability limits) remain in effect.',
      ],
    },
    {
      id: 'law',
      title: 'Governing law and disputes',
      blocks: [
        `These Terms are governed by ${site.governingLaw}. Please contact us first so we can try to resolve any problem informally. If that does not work, disputes will be handled by ${site.courts}.`,
      ],
    },
    {
      id: 'contact',
      title: 'Contact',
      blocks: [`${site.legalEntity}, ${site.address}. Email: ${mail}.`],
    },
  ],
};

/* ───────────────────────────── PRIVACY POLICY ───────────────────────────── */
const privacy = {
  slug: 'privacy',
  path: '/privacy',
  title: 'Privacy Policy',
  audience: 'Everyone',
  summary: `What personal data ${S} collects, why, who it is shared with, and the choices you have.`,
  keyPoints: [
    'We collect what we need to run your account, courses and payments — and nothing for advertising.',
    'Passwords and one-time codes are stored only in scrambled (hashed) form.',
    'Payment card and wallet details stay with shurjoPay; we keep only the order record.',
    'Text you send to AI features is processed by the AI provider we use to answer you.',
    'We use browser storage to keep you signed in, not tracking or advertising cookies.',
    `You can ask to see, correct or delete your data at ${privacyMail}.`,
  ],
  sections: [
    {
      id: 'who',
      title: 'Who we are',
      blocks: [
        `${site.legalEntity} (${site.address}) operates ${S} and is responsible for the personal data described here. Contact us about privacy at ${privacyMail}.`,
      ],
    },
    {
      id: 'collect',
      title: 'Data we collect',
      blocks: [
        '**Information you give us**',
        { list: [
          'Account details: first and last name, email address, password (stored only as a bcrypt hash), role (learner or instructor), and optionally a mobile number, profile photo, bio or area of expertise.',
          'The date you accepted these policies and the date you verified your email.',
          'Learning activity: enrolments, lesson progress, notes and bookmarks, quiz answers, assignment submissions, grades, certificates, discussion posts and replies.',
          'Payments: order amount, course, payment method, transaction and gateway IDs, payment status, and for checkout the name, phone and address you enter for the payment gateway.',
          'Instructors: course content you upload, earnings, and payout details you provide (such as a bKash/Nagad number or bank account).',
          'Messages you send us, enterprise enquiries, refund and withdrawal reasons.',
        ] },
        '**Information collected automatically**',
        { list: [
          'Security and access logs: IP address, browser/device type, sign-in times, failed sign-in attempts, and when protected videos are played.',
          'Audit records of important actions (for example payment approvals or admin changes).',
          'Records of emails we send you (address, type of email, time and delivery status).',
        ] },
        'We do not collect national ID numbers and we do not use advertising trackers.',
      ],
    },
    {
      id: 'use',
      title: 'How we use your data',
      blocks: [
        { list: [
          '**To provide the service** — create and secure your account, deliver courses, track progress, grade work and issue certificates.',
          '**To process payments and refunds** — record orders, pay instructors their share and handle withdrawals.',
          '**To communicate** — send verification and password-reset codes, receipts, enrolment and grade notices, lecture schedules and reminders, payout updates and important announcements.',
          '**To keep the platform safe** — prevent fraud and account takeover, enforce content protection and our policies.',
          '**To improve** — understand which features are used so we can fix problems and improve courses.',
        ] },
        'We rely on the need to perform our agreement with you, our legitimate interest in running a secure platform, legal obligations (for example keeping financial records), and your consent where we ask for it.',
      ],
    },
    {
      id: 'ai',
      title: 'AI features and your data',
      blocks: [
        'When you use an AI feature (tutor chat, summaries, quiz or study-plan generation, essay feedback, plagiarism checks), the text you enter and relevant course content are sent to the AI provider configured by our administrators — currently one or more of Google (Gemini), OpenAI or Anthropic — so it can generate a response.',
        { list: [
          'We send only what is needed for that request.',
          'Providers process the data under their own terms for API customers; we choose providers and settings that do not use the data to train public models where that option is available.',
          'Please do not put passwords, payment details or sensitive personal information into AI tools.',
        ] },
      ],
    },
    {
      id: 'sharing',
      title: 'Who we share data with',
      blocks: [
        'We do not sell your personal data. We share it only as needed:',
        { list: [
          '**Instructors** see the names, progress, submissions and grades of learners in their courses, and discussion posts in those courses.',
          '**Other learners** see your name and posts in course discussions, and your name and points if you appear on the leaderboard.',
          '**Anyone with a certificate number** can view that certificate’s verification page (name, course, date).',
          '**shurjoPay** and your bank or wallet provider, to process payments.',
          '**Email providers** (such as Google Workspace/Gmail SMTP) to deliver our emails.',
          '**AI providers**, as described above.',
          '**Hosting and infrastructure providers** that store our servers and databases.',
          '**Authorities**, when the law requires it or to protect the rights and safety of users.',
        ] },
      ],
    },
    {
      id: 'cookies',
      title: 'Cookies and browser storage',
      blocks: [
        `${S} uses your browser’s local storage to keep you signed in (a sign-in token and your basic profile) and to remember settings such as video player and transcript preferences. These are strictly necessary for the site to work.`,
        'We do not use advertising or cross-site tracking cookies. Signing out removes the sign-in token. You can also clear site data in your browser settings at any time.',
        { note: 'If we add analytics or any non-essential cookies in future, we will update this section and ask for your consent first.' },
      ],
    },
    {
      id: 'security',
      title: 'How we protect your data',
      blocks: [
        { list: [
          'Passwords are hashed with bcrypt; verification and reset codes are hashed and expire within minutes.',
          'Sign-in, sign-up and code entry are rate-limited, and accounts lock temporarily after repeated failed attempts.',
          'Stored mailbox credentials are encrypted (AES-256-GCM).',
          'Course media and documents are delivered through short-lived signed links.',
          'Access to admin tools is limited to authorised staff and important actions are logged.',
        ] },
        'No system is perfectly secure. If a breach affects your data we will notify you and the relevant authorities as required by law.',
      ],
    },
    {
      id: 'retention',
      title: 'How long we keep data',
      blocks: [
        { list: [
          'Account and learning records: while your account is open, and up to 2 years after it closes so certificates remain verifiable and disputes can be resolved.',
          'Payment, refund and payout records: as long as tax and accounting law requires (typically up to 6 years).',
          'Security, media-access and email logs: generally up to 12 months.',
          'Unverified sign-ups: removed once the verification code expires or is replaced.',
        ] },
      ],
    },
    {
      id: 'rights',
      title: 'Your choices and rights',
      blocks: [
        'You can update your profile at any time. You can also ask us to:',
        { list: [
          'give you a copy of the personal data we hold about you;',
          'correct inaccurate data;',
          'delete your account and data (except records we must keep by law);',
          'stop a particular use of your data, where the law allows.',
        ] },
        `Email ${privacyMail} from the address on your account. We will reply within 30 days. Account, security and transaction emails are part of the service and cannot be switched off while your account is open.`,
      ],
    },
    {
      id: 'children',
      title: 'Children',
      blocks: [
        `${S} is not intended for children under ${site.minimumAge}. Learners aged ${site.minimumAge}–17 need a parent or guardian’s permission. If you believe a child under ${site.minimumAge} has created an account, contact us and we will remove it.`,
      ],
    },
    {
      id: 'transfers',
      title: 'International transfers',
      blocks: [
        `Some providers we use (such as AI and email providers) may process data outside ${site.country}. When that happens we rely on their contractual and security commitments to protect it.`,
      ],
    },
    {
      id: 'changes',
      title: 'Changes to this policy',
      blocks: [
        'We will update the effective date when this policy changes and tell you by email or a notice on the site if the changes are significant.',
      ],
    },
  ],
};

/* ───────────────────────── REFUND & WITHDRAWAL POLICY ───────────────────────── */
const refunds = {
  slug: 'refund-policy',
  path: '/refund-policy',
  title: 'Refund & Withdrawal Policy',
  audience: 'Learners',
  summary: 'How to withdraw from a paid course, how refund requests are reviewed, and where the money goes.',
  keyPoints: [
    'Request a withdrawal from **My Enrollments** and give a short reason.',
    'The instructor reviews it first, then our admin team makes the final decision.',
    'Approved refunds are credited in full to your **SmartLearn wallet**, usable for any course.',
    'Your access to the course ends once the refund is approved.',
    'Payments that fail or are rejected are never charged as an enrolment.',
  ],
  sections: [
    {
      id: 'scope',
      title: 'What this policy covers',
      blocks: [
        `This policy applies to paid course enrolments bought on ${S}, whether paid through shurjoPay or with wallet balance. Free courses can be left at any time with no refund involved.`,
      ],
    },
    {
      id: 'how',
      title: 'How to request a withdrawal and refund',
      blocks: [
        { list: [
          'Go to **My Enrollments**, find the course and select **Withdraw Course & Request Refund**.',
          'Pick a reason or write your own (at least a few words). Only one open request per course is allowed.',
          'You can follow the status of your request on the same page and will receive updates.',
        ] },
        { note: 'Withdrawals can be switched off by our administrators during special periods (for example while a course is being audited). When they are off, the request button explains why.' },
      ],
    },
    {
      id: 'review',
      title: 'How requests are reviewed',
      blocks: [
        '**Step 1 – Instructor review.** The course instructor reviews your request. If they accept, their 90% share of your payment is returned to the platform account.',
        '**Step 2 – Admin decision.** Our admin team makes the final decision and, if approved, issues the refund. Some courses go straight to admin review.',
        'Requests are reviewed fairly, case by case. We consider things like:',
        { list: [
          'how long ago you enrolled;',
          'how much of the course you have completed and whether a certificate has been issued;',
          'technical problems or content that was materially different from the course description;',
          'whether the request appears to be part of repeated buy-and-refund behaviour or a breach of our policies.',
        ] },
        'Requests made soon after purchase, before significant progress, are the most likely to be approved. If a request is declined you will be told the reason.',
      ],
    },
    {
      id: 'payout',
      title: 'How refunds are paid',
      blocks: [
        'Approved refunds are credited for the **full amount you paid** to your SmartLearn wallet. You can use the balance to buy any other course.',
        `If you need the refund returned to your original payment method instead (for example because you are closing your account), email ${mail} with your order or transaction ID. Gateway or bank charges for reversals may apply and timing depends on your bank or mobile-wallet provider.`,
      ],
    },
    {
      id: 'access',
      title: 'What happens to your access',
      blocks: [
        'When a refund is approved your enrolment is dropped and access to the course materials ends. Progress records may be kept so that you can resume if you buy the course again later.',
      ],
    },
    {
      id: 'failed',
      title: 'Failed, cancelled or rejected payments',
      blocks: [
        { list: [
          'If a shurjoPay payment fails or you cancel it, you are not enrolled and nothing is kept by us. If your bank shows a deduction for a failed payment, it is usually reversed automatically by the provider; contact us with the transaction ID if it is not.',
          'If our team rejects a payment that needs review (for example because it could not be verified), you will be told by email and any amount that reached us will be returned.',
          'If the paid amount does not match the order, the order is held and our team will contact you to resolve it.',
        ] },
      ],
    },
    {
      id: 'exceptions',
      title: 'When refunds are not available',
      blocks: [
        'Refunds may be refused where a learner has broken the [Terms of Use](/terms) or the [Academic Integrity & Acceptable Use Policy](/academic-integrity) — for example by recording or sharing course videos or sharing an account.',
      ],
    },
    {
      id: 'contact',
      title: 'Questions',
      blocks: [`Email ${mail} with your order or transaction ID and we will help.`],
    },
  ],
};

/* ─────────────────────────── INSTRUCTOR AGREEMENT ─────────────────────────── */
const instructor = {
  slug: 'instructor-agreement',
  path: '/instructor-agreement',
  title: 'Instructor Agreement',
  audience: 'Instructors',
  summary: `Additional terms for teaching on ${S}: publishing courses, earnings, payouts and content rules.`,
  keyPoints: [
    'You keep ownership of your courses and give us a licence to host and sell them.',
    'You earn **90%** of each verified sale; the platform keeps **10%**.',
    'New courses may need admin approval before they are published.',
    'Request payouts to bKash, Nagad or bank once you reach the minimum balance.',
    'Accepted refunds return your 90% share for that sale.',
  ],
  sections: [
    {
      id: 'scope',
      title: 'About this agreement',
      blocks: [
        `This agreement applies in addition to the [Terms of Use](/terms) when you register as an instructor or publish content on ${S}.`,
      ],
    },
    {
      id: 'content',
      title: 'Your courses and content rights',
      blocks: [
        'You keep ownership of the courses, videos, documents and other material you upload. You grant us a worldwide, non-exclusive licence to host, stream, display, translate captions for, promote and sell access to your content on the platform, and to let enrolled learners view it as described in the Terms.',
        { list: [
          'You confirm you own or have permission to use everything in your course, including music, images, code and third-party material.',
          'Content must be accurate, up to date and match the course description and price.',
          'Do not include hidden promotions, links that move learners off-platform to avoid fees, or material that breaks the [Academic Integrity & Acceptable Use Policy](/academic-integrity).',
          'Learners who already enrolled keep access if you remove a course, unless we agree otherwise or the content breaks the law.',
        ] },
      ],
    },
    {
      id: 'approval',
      title: 'Publishing and approval',
      blocks: [
        'Our administrators may require new or changed courses to be reviewed before they go live, and may decline, unpublish or ask for changes to content that does not meet our quality or policy standards. We will tell you the reason.',
        'Administrators can also adjust instructor permissions (such as creating courses, uploading modules or receiving payments) if this agreement is broken.',
      ],
    },
    {
      id: 'earnings',
      title: 'Earnings and fees',
      blocks: [
        { list: [
          'For each verified sale of your course you earn **90%** of the price paid; ' + S + ' keeps **10%** as a platform fee.',
          'Payments first arrive in the platform account. Once a payment is verified (and approved by an admin where approval is required), your 90% share is transferred to your instructor account balance and you are notified by email.',
          'Free enrolments and promotional access do not generate earnings.',
        ] },
      ],
    },
    {
      id: 'payouts',
      title: 'Payouts',
      blocks: [
        { list: [
          'Request a payout from your earnings page to **bKash, Nagad or bank transfer** once your balance reaches the minimum payout amount shown there (currently set by our administrators).',
          'You can have one payout request under review at a time. Our team reviews it and you will be emailed when it is approved, paid or declined, with a note where relevant.',
          'Make sure your payout details are correct; we are not responsible for payments sent to details you supplied incorrectly.',
          'You are responsible for any taxes due on your earnings.',
        ] },
      ],
    },
    {
      id: 'refunds',
      title: 'Refunds',
      blocks: [
        'Learners may request a withdrawal under the [Refund & Withdrawal Policy](/refund-policy). You review the request first; if you accept it, your 90% share from that sale is returned to the platform account so the learner can be refunded in full. Please review requests promptly and fairly.',
      ],
    },
    {
      id: 'conduct',
      title: 'Teaching standards',
      blocks: [
        { list: [
          'Treat learners respectfully and answer course questions within a reasonable time.',
          'Grade fairly. AI-suggested grades and plagiarism results are aids — review them before publishing a grade.',
          'Use learner data only to teach your course on SmartLearn; do not contact learners for unrelated purposes or export their data.',
          'Schedule live or scheduled lectures accurately; learners receive emails when you schedule, change or cancel them.',
        ] },
      ],
    },
    {
      id: 'end',
      title: 'Ending this agreement',
      blocks: [
        `You can stop teaching at any time by unpublishing your courses and emailing ${mail}. We pay out any approved earnings due, minus any refunds owed. We may end this agreement for serious or repeated breaches, fraud, or legal reasons.`,
      ],
    },
  ],
};

/* ──────────────────── ACADEMIC INTEGRITY & ACCEPTABLE USE ──────────────────── */
const integrity = {
  slug: 'academic-integrity',
  path: '/academic-integrity',
  title: 'Academic Integrity & Acceptable Use',
  audience: 'Learners & instructors',
  summary: 'The honesty rules for quizzes and assignments, how AI may be used, and behaviour that is not allowed.',
  keyPoints: [
    'Your quizzes and assignments must be your own work.',
    'Use AI to learn and get feedback — not to write graded answers for you, unless the instructor allows it.',
    'Never record, download or share course videos or materials.',
    'Be respectful in discussions; no harassment, spam or illegal content.',
    'Breaking these rules can mean a zero grade, a revoked certificate or a closed account.',
  ],
  sections: [
    {
      id: 'integrity',
      title: 'Academic honesty',
      blocks: [
        'Certificates only mean something if they are earned honestly. When you take quizzes and submit assignments:',
        { list: [
          'Submit work that is your own, and credit any sources you use.',
          'Do not copy from other learners, share quiz answers, or let someone else complete work or exams for you.',
          'Do not use more than one account, or tools that get around time limits or attempt limits.',
        ] },
        'Submissions may be checked with automated plagiarism detection. Instructors review the results before deciding on any action.',
      ],
    },
    {
      id: 'ai-use',
      title: 'Using AI responsibly',
      blocks: [
        { list: [
          '**Allowed:** asking the AI tutor to explain concepts, generating practice quizzes, summarising lessons, planning your study, and getting feedback on drafts.',
          '**Not allowed:** submitting AI-generated text or code as your own graded answer, unless the instructor’s instructions say AI use is permitted — and then you must say how you used it.',
          'Remember AI can be wrong; you are responsible for what you submit.',
        ] },
      ],
    },
    {
      id: 'content',
      title: 'Respecting course content',
      blocks: [
        { list: [
          'Do not download, screen-record, photograph, re-upload or distribute lecture videos, documents or quizzes.',
          'Do not share your account or let others watch through it.',
          'Do not try to remove watermarks, bypass signed links or otherwise defeat content protection.',
        ] },
      ],
    },
    {
      id: 'conduct',
      title: 'Community conduct',
      blocks: [
        'In discussions, messages and anywhere else on the platform, do not post or send:',
        { list: [
          'harassment, hate speech, threats or bullying;',
          'sexual content, violent content or anything illegal;',
          'spam, advertising, scams or links to malware;',
          'other people’s personal information without permission;',
          'content that infringes someone else’s copyright or trademark.',
        ] },
      ],
    },
    {
      id: 'security',
      title: 'Platform security',
      blocks: [
        { list: [
          'Do not try to access accounts, data or admin areas you are not authorised to use.',
          'Do not probe, scan or overload our systems, scrape content, or interfere with other users.',
          `If you find a security problem, please report it privately to ${mail} instead of exploiting or publicising it.`,
        ] },
      ],
    },
    {
      id: 'enforcement',
      title: 'What happens if rules are broken',
      blocks: [
        'Depending on how serious it is, we or the instructor may: give a warning; give a zero for the affected work; remove posts; revoke a certificate; suspend course access without refund; or close the account. Serious cases may be reported to the authorities.',
        `You can ask for a decision to be reviewed by emailing ${mail} within 14 days.`,
      ],
    },
    {
      id: 'report',
      title: 'Reporting a problem',
      blocks: [`To report cheating, abusive behaviour or content that breaks these rules, email ${mail} with links or screenshots.`],
    },
  ],
};

export const POLICIES = [terms, privacy, refunds, instructor, integrity];
export const getPolicy = (slug) => POLICIES.find((p) => p.slug === slug) || null;
