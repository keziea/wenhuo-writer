/**
 * 发布前仓库清洁审计：扫描当前跟踪文件、未跟踪文件与完整 Git 历史，
 * 阻断用户书稿、数据库、设置、备份、安装包与构建产物进入公开仓库。
 * 运行：npm run check:repo（无 git 命令的环境可用 GIT_EXE 指定 git 可执行文件）
 * 服务需求：REQ-058；对应功能：FEAT-045（交付与文档可追溯）
 */
'use strict';

const { execFileSync } = require('child_process');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const GIT = process.env.GIT_EXE || 'git';

function git(args) {
  return execFileSync(GIT, args, {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
}

const RULES = [
  { label: '书稿目录', re: /(^|\/)(\.meta|01_正文|02_设定资料|03_灵感碎片池|04_导出备份)\// },
  { label: '依赖/构建目录', re: /(^|\/)(node_modules|dist|release|\.e2e|\.e2e-packaged|\.readme-shots)\// },
  { label: '数据库/设置/备份', re: /\.(sqlite|sqlite3|db|sqlite-journal|sqlite-wal|sqlite-shm)$/i },
  { label: '数据库/设置/备份', re: /(^|\/)(library\.sqlite[^/]*|window-state\.json)$/i },
  { label: '数据库/设置/备份', re: /(^|\/)database-backups\// },
  { label: '二进制/安装包', re: /\.(exe|msi|zip|7z|rar|blockmap)$/i },
];

function normalize(p) {
  return String(p || '').replace(/\\/g, '/').replace(/^\.\//, '').trim();
}

function findRule(file) {
  return RULES.find((rule) => rule.re.test(file)) || null;
}

function main() {
  let tracked = [];
  let untracked = [];
  let history = [];

  try {
    tracked = git(['ls-files', '-z']).split('\0').map(normalize).filter(Boolean);
    untracked = git(['ls-files', '--others', '--exclude-standard', '-z'])
      .split('\0')
      .map(normalize)
      .filter(Boolean);
    history = git(['log', '--all', '--pretty=format:', '--name-only'])
      .split(/\r?\n/)
      .map(normalize)
      .filter(Boolean);
  } catch (err) {
    console.error(`[check-repo] 无法读取 Git 仓库（GIT_EXE=${GIT}）：${err.message}`);
    process.exit(1);
  }

  const all = new Set([...tracked, ...history, ...untracked]);
  const issues = [];
  for (const file of all) {
    const rule = findRule(file);
    if (rule) issues.push(`${rule.label}: ${file}`);
  }

  console.log(
    `[check-repo] 已检查：跟踪文件 ${tracked.length} 个，未跟踪文件 ${untracked.length} 个，历史路径 ${new Set(history).size} 条。`
  );

  if (issues.length > 0) {
    console.error(`[check-repo] FAIL：发现 ${issues.length} 条不应进入公开仓库的路径：`);
    for (const line of issues) console.error(`  - ${line}`);
    process.exit(1);
  }

  console.log('[check-repo] PASS：当前文件与 Git 历史均不含用户书稿、数据库、设置、备份或安装包。');
}

main();