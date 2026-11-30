#!/usr/bin/env node
/*
 * Publish the Windows installers to GitHub Releases.
 *   npm run publish            build and publish
 *   npm run publish -- --draft build and upload as a draft (nothing public yet)
 * Refuses to run with uncommitted or unpushed work, so a release always matches GitHub.
 */
'use strict';
const { execSync } = require('child_process');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const run = (cmd, opts = {}) => execSync(cmd, { cwd: ROOT, encoding: 'utf8', ...opts });
const stop = (msg) => {
  console.error(`\n  Not published: ${msg}\n`);
  process.exit(1);
};

if (run('git status --porcelain').trim()) stop('there are uncommitted changes. Commit them first.');
run('git fetch -q origin');
const branch = run('git branch --show-current').trim();
if (run(`git rev-list --count origin/${branch}..HEAD`).trim() !== '0') stop(`${branch} has commits that are not pushed yet.`);

const draft = process.argv.includes('--draft');
const version = require('../package.json').version;
console.log(`\n  Publishing LifeLine ${version}${draft ? ' as a draft' : ''}…\n`);
if (draft) process.env.EP_DRAFT = 'true';
process.env.GH_TOKEN = process.env.GH_TOKEN || run('gh auth token').trim();
run('npx electron-builder --win --publish always', { stdio: 'inherit' });
console.log(`\n  Done: https://github.com/alistotleLB/LifeLine/releases/tag/v${version}\n`);
