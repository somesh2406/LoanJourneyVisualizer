// Builds and packs the SDK, then installs the tarball here the way an external app would.
// Runs before `npm run dev` and `npm run build`, so the showcase never runs a stale SDK.
// Plain Node only (no rm -rf, no POSIX paths) so it works from cmd.exe and PowerShell too.
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const demo = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const sdk = resolve(demo, '../../packages/loan-journey-visualizer');
const vendor = join(demo, 'vendor');
const { version } = JSON.parse(readFileSync(join(sdk, 'package.json'), 'utf8'));
const tarball = join(vendor, `loan-journey-visualizer-sdk-${version}.tgz`);

const run = (cmd, cwd) => {
  console.log(`\n> ${cmd}`);
  execSync(cmd, { cwd, stdio: 'inherit' });
};

if (!existsSync(join(sdk, 'node_modules'))) run('npm install --no-audit --no-fund', sdk);
run('npm run build', sdk);
mkdirSync(vendor, { recursive: true });
run(`npm pack --pack-destination "${vendor}"`, sdk);
if (!existsSync(tarball)) throw new Error(`npm pack did not produce ${tarball}`);
// Remove the installed copy so npm cannot keep an older build of the same version.
rmSync(join(demo, 'node_modules', '@loan-journey-visualizer'), { recursive: true, force: true });
run(`npm install --no-audit --no-fund "${tarball}"`, demo);
console.log(`\nInstalled @loan-journey-visualizer/sdk ${version} from the current source.`);
