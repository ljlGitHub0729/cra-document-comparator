#!/usr/bin/env bash
# Run as root on the Linux server. The ZIP must contain project files at its root.
set -Eeuo pipefail
umask 022

PACKAGE=/tmp/cra-document-comparator-update.zip
PROJECT=/opt/cra-tool/cra-document-comparator
SERVICE=cra-tool
PYTHON="$PROJECT/.venv/bin/python"

if [[ $EUID -ne 0 ]]; then
  echo '请使用 root 或 sudo bash /opt/cra-tool/update-cra-tool.sh 运行。' >&2
  exit 1
fi
for command in unzip systemctl flock cp mktemp; do
  command -v "$command" >/dev/null || { echo "缺少命令：$command" >&2; exit 1; }
done
exec 9>/run/lock/cra-tool-update.lock
flock -n 9 || { echo '已有更新正在进行，请勿重复运行。' >&2; exit 1; }
[[ -f "$PACKAGE" ]] || { echo "找不到更新包：$PACKAGE" >&2; exit 1; }
[[ -d "$PROJECT" && -x "$PYTHON" ]] || { echo '项目目录或 Python 虚拟环境不存在，已停止。' >&2; exit 1; }

STAGING=$(mktemp -d /opt/cra-tool/update-staging-XXXXXXXX)
chmod 700 "$STAGING"
# Copy first so a concurrent upload cannot change the package during extraction.
cp -- "$PACKAGE" "$STAGING/package.zip"
echo '检查更新包…'
"$PYTHON" - "$STAGING/package.zip" <<'PY'
import stat
import sys
import zipfile
from pathlib import PurePosixPath

with zipfile.ZipFile(sys.argv[1]) as archive:
    names = set()
    total = 0
    for item in archive.infolist():
        path = PurePosixPath(item.filename)
        if (path.is_absolute() or '..' in path.parts or '\\' in item.filename
                or not path.parts or any(ord(c) < 32 for c in item.filename)):
            raise SystemExit('更新包存在不安全路径，已停止。')
        if any(p.startswith('.') or p == '__pycache__' for p in path.parts):
            raise SystemExit('更新包包含隐藏目录、依赖环境或缓存，请使用纯代码更新包。')
        mode = item.external_attr >> 16
        if stat.S_ISLNK(mode):
            raise SystemExit('更新包不能包含符号链接。')
        if item.filename in names:
            raise SystemExit('更新包存在重复路径。')
        names.add(item.filename)
        total += item.file_size
    if total > 512 * 1024 * 1024:
        raise SystemExit('更新包解压后超过 512 MB，已停止。')
    if not {'server.py', 'static/index.html'} <= names:
        raise SystemExit('更新包根目录必须直接包含 server.py 和 static/index.html，不要套一层项目文件夹。')
    if archive.testzip():
        raise SystemExit('更新包损坏，已停止。')
PY
unzip -q "$STAGING/package.zip" -d "$STAGING/files"

# Refuse to follow existing symlinks while copying the update.
"$PYTHON" - "$STAGING/files" "$PROJECT" <<'PY'
import sys
from pathlib import Path
source, target = map(Path, sys.argv[1:])
for entry in source.rglob('*'):
    destination = target / entry.relative_to(source)
    for node in [destination, *destination.parents]:
        if node == target.parent:
            break
        if node.is_symlink():
            raise SystemExit(f'目标路径存在符号链接，停止更新：{node}')
    if destination.exists() and entry.is_dir() != destination.is_dir():
        raise SystemExit(f'目标文件类型冲突：{destination}')
PY

BACKUP=$(mktemp -d /opt/cra-tool/backup-before-update-XXXXXXXX)
chmod 700 "$BACKUP"
echo "备份当前项目到：$BACKUP/project"
cp -a -- "$PROJECT" "$BACKUP/project"
echo '覆盖更新文件（保留虚拟环境和未包含在包中的文件）…'
on_failure() {
  local code=$?
  echo "更新未完成，错误码：$code。请勿删除备份：$BACKUP/project" >&2
  echo "检查服务：systemctl status $SERVICE --no-pager" >&2
  echo "查看日志：journalctl -u $SERVICE -n 80 --no-pager" >&2
  echo '不会自动删除或回滚文件；请先检查错误原因。' >&2
  exit "$code"
}
trap on_failure ERR
systemctl stop "$SERVICE"
cp -R --no-preserve=ownership -- "$STAGING/files/." "$PROJECT/"
# Only adjust the files supplied by this update, not the existing environment.
"$PYTHON" - "$STAGING/files" "$PROJECT" <<'PY'
import sys
from pathlib import Path
source, target = map(Path, sys.argv[1:])
for entry in source.rglob('*'):
    (target / entry.relative_to(source)).chmod(0o755 if entry.is_dir() else 0o644)
PY
systemctl restart "$SERVICE"
sleep 3
systemctl is-active --quiet "$SERVICE"
systemctl status "$SERVICE" --no-pager
echo
echo '更新完成。请刷新浏览器并重新上传报告。'
echo "备份：$BACKUP/project"
echo "本次解压文件：$STAGING（为便于排查暂时保留）"
echo '成功启动不代表全部功能已验证，请进行一次实际报告审核。'
