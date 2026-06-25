import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

console.log('📦 Starting Production Build for Approve-Flow...');

try {
  // 1. Build Client
  console.log('🤖 Building React client...');
  execSync('npm run build', { cwd: path.resolve('client'), stdio: 'inherit' });

  // 2. Build Server (TSC)
  console.log('💻 Compiling TypeScript backend...');
  execSync('npm run build:server', { stdio: 'inherit' });

  // 3. Create dist/public and copy client assets
  console.log('🚚 Packaging client assets into server distribution folder...');
  const distPublic = path.resolve('dist/public');
  if (fs.existsSync(distPublic)) {
    fs.rmSync(distPublic, { recursive: true });
  }
  fs.mkdirSync(distPublic, { recursive: true });
  fs.cpSync(path.resolve('client/dist'), distPublic, { recursive: true });

  console.log('✨ Build complete! Run "npm start" or publish to npm.');
} catch (err) {
  console.error('❌ Build failed:', err);
  process.exit(1);
}
