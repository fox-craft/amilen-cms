'use strict';
/**
 * Creates an administrator, or sets a new password for an existing user.
 *   npm run admin:create
 *   npm run admin:reset-password
 * Asks for the details; the password is not shown or saved in the shell history.
 */
const path = require('path');
const readline = require('readline');
const { createStrapi } = require('@strapi/strapi');

const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY });
const answers = rl[Symbol.asyncIterator]();
async function ask(question, hidden = false) {
  process.stdout.write(question);
  const original = rl._writeToOutput;
  if (hidden) rl._writeToOutput = () => {};
  const { value = '' } = await answers.next();
  rl._writeToOutput = original;
  if (hidden) process.stdout.write('\n');
  return hidden ? value : value.trim();
}

async function main() {
  const reset = process.argv[2] === 'reset-password';
  const firstname = reset ? undefined : await ask('First name: ');
  const lastname = reset ? undefined : await ask('Last name: ');
  const email = (await ask('Email: ')).toLowerCase();
  const password = await ask('Password (8+ characters, upper and lower case, a number): ', true);
  const again = await ask('Password again: ', true);
  rl.close();

  if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error('That is not a valid email address.');
  if (password !== again) throw new Error('The passwords do not match.');
  if (password.length < 8 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password))
    throw new Error('Password needs 8+ characters with upper case, lower case and a number.');
  if (Buffer.byteLength(password) > 72) throw new Error('Password is too long (72 bytes at most).');

  const appDir = path.resolve(__dirname, '..');
  const app = await createStrapi({ appDir, distDir: path.join(appDir, 'dist') }).load();
  try {
    const users = app.service('admin::user');
    const exists = await users.exists({ email });
    if (reset) {
      if (!exists) throw new Error(`No user with the email ${email}.`);
      await users.resetPasswordByEmail(email, password);
      console.log(`Password changed for ${email}.`);
    } else {
      if (exists) throw new Error(`${email} already has an account.`);
      const role = await app.service('admin::role').getSuperAdmin();
      await users.create({ firstname, lastname, email, password, isActive: true, roles: [role.id] });
      console.log(`Administrator ${email} created.`);
    }
  } finally {
    await app.destroy();
  }
}

main().then(() => process.exit(0), (error) => {
  console.error(`Error: ${error.message}`);
  process.exit(1);
});
