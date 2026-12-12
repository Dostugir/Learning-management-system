/**
 * ============================================================
 * SmartLearn LMS - Real Admin Account Bootstrap / Promoter
 * ============================================================
 *
 * Non-destructive CLI utility to create a new verified Admin user or
 * promote an existing real user account to the `admin` role.
 *
 * Usage:
 *   npm run create-admin
 *   node scripts/createAdmin.js --email you@example.com --password YourPass123 --firstName First --lastName Last
 */

const path = require('path');
const readline = require('readline');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const connectDB = require('../config/db');
const User = require('../models/User');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const parseCliArgs = (argv) => {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith('--')) continue;
    const eqIdx = arg.indexOf('=');
    if (eqIdx !== -1) {
      out[arg.slice(2, eqIdx)] = arg.slice(eqIdx + 1);
    } else if (argv[i + 1] && !argv[i + 1].startsWith('--')) {
      out[arg.slice(2)] = argv[i + 1];
      i += 1;
    }
  }
  return out;
};

const ask = (rl, question) =>
  new Promise((resolve) => rl.question(question, (ans) => resolve(ans.trim())));

const validatePassword = (password) =>
  password.length >= 8 && /[A-Za-z]/.test(password) && /\d/.test(password);

const run = async () => {
  const args = parseCliArgs(process.argv.slice(2));
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

  try {
    const rawEmail = args.email || (await ask(rl, 'Admin email address: '));
    const email = String(rawEmail || '').toLowerCase().trim();
    if (!EMAIL_RE.test(email)) {
      console.error('❌ Please enter a valid email address.');
      process.exit(1);
    }

    await connectDB();

    const existing = await User.findOne({ email });
    if (existing) {
      existing.role = 'admin';
      existing.isActive = true;
      existing.emailVerifiedAt = existing.emailVerifiedAt || new Date();
      if (args.firstName) existing.firstName = String(args.firstName).trim();
      if (args.lastName) existing.lastName = String(args.lastName).trim();
      if (args.password) {
        if (!validatePassword(args.password)) {
          console.error('❌ Password must be at least 8 characters with at least one letter and one number.');
          process.exit(1);
        }
        existing.password = args.password;
      }
      await existing.save();
      console.log(`✅ Existing account "${existing.email}" promoted/verified as Admin.`);
      process.exit(0);
    }

    const firstName = args.firstName || (await ask(rl, 'First name: ')) || 'Platform';
    const lastName = args.lastName || (await ask(rl, 'Last name: ')) || 'Admin';
    const password = args.password || (await ask(rl, 'Password (min 8 chars, letter + number): '));

    if (!validatePassword(String(password || ''))) {
      console.error('❌ Password must be at least 8 characters and include at least one letter and one number.');
      process.exit(1);
    }

    const created = await User.create({
      firstName: String(firstName).trim(),
      lastName: String(lastName).trim(),
      email,
      password,
      role: 'admin',
      isActive: true,
      emailVerifiedAt: new Date(),
      termsAcceptedAt: new Date(),
      bio: 'SmartLearn LMS Administrator',
    });

    console.log(`✅ Verified Admin account created for "${created.email}".`);
    process.exit(0);
  } catch (error) {
    console.error('❌ Admin setup failed:', error.message);
    process.exit(1);
  } finally {
    rl.close();
  }
};

run();
