import { connectDB, disconnectDB } from '../src/config/db.js';
import { ROLES } from '../src/config/constants.js';
import { env } from '../src/config/env.js';
import { User } from '../src/models/User.js';

async function run() {
  const email = process.argv[2] || process.env.ADMIN_EMAIL;
  const password = process.argv[3] || process.env.ADMIN_PASSWORD;
  const fullName = process.argv[4] || 'PinkRide Goa Administrator';
  const mobile = process.argv[5] || '9822000001';
  const setupSecret = process.env.ADMIN_SETUP_SECRET;

  if (!email || !password) {
    console.error('Usage: node scripts/createAdmin.js <email> <password> [fullName] [mobile]');
    process.exit(1);
  }
  if (env.isProd && !setupSecret) {
    console.error('ADMIN_SETUP_SECRET must be set in production.');
    process.exit(1);
  }

  await connectDB();
  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    console.log(`Admin already exists: ${existing.email}`);
    await disconnectDB();
    return;
  }

  const passwordHash = await User.hashPassword(password);
  const admin = await User.create({
    userCode: `ADM-${Date.now().toString().slice(-5)}`,
    fullName,
    email: email.toLowerCase(),
    mobile,
    passwordHash,
    role: ROLES.ADMIN,
    isMobileVerified: true,
  });

  console.log(`Admin account created successfully: ${admin.email} (${admin.userCode})`);
  await disconnectDB();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
