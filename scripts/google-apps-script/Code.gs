/**
 * PunEdu (EduConnect SaaS) — Google Drive Database Bridge (0đ Vĩnh Viễn)
 * ---------------------------------------------------------------------
 * Triển khai làm Web App trên Google Apps Script gắn trực tiếp vào Google Drive cá nhân:
 *   - Lưu CSDL chính tại: My Drive / PunEdu_Database / educonnect-db.json
 *   - Tự động sao lưu theo ngày (giữ 14 ngày): PunEdu_Database / backups / educonnect-YYYY-MM-DD.json
 *   - Bảo vệ toàn bộ request bằng HMAC-SHA256 + kiểm tra timestamp (±300s) + chống replay nonce.
 */

var FOLDER_NAME = 'PunEdu_Database';
var BACKUP_FOLDER_NAME = 'backups';
var PRIMARY_FILE_NAME = 'educonnect-db.json';
var BACKUP_RETENTION_DAYS = 14;
var MAX_CLOCK_SKEW_SEC = 300;
var NONCE_TTL_SEC = 360;

/**
 * Chạy hàm này 1 lần trong trình soạn thảo Apps Script (sau khi thay giá trị secret)
 * hoặc tự thêm cặp khóa BRIDGE_SECRET trong Project Settings -> Script Properties.
 */
function setupBridgeSecret(secretValue) {
  if (!secretValue || String(secretValue).length < 16) {
    throw new Error('BRIDGE_SECRET phải dài tối thiểu 16 ký tự.');
  }
  PropertiesService.getScriptProperties().setProperty('BRIDGE_SECRET', String(secretValue).trim());
  var layout = ensureFolderLayout_();
  return {
    ok: true,
    folderId: layout.rootFolder.getId(),
    backupFolderId: layout.backupFolder.getId(),
  };
}

function doGet() {
  return jsonOut_({
    ok: true,
    service: 'PunEdu Google Drive Database Bridge',
    configured: Boolean(PropertiesService.getScriptProperties().getProperty('BRIDGE_SECRET')),
    serverTime: new Date().toISOString(),
  });
}

function doPost(e) {
  try {
    var rawBody = e && e.postData && e.postData.contents ? String(e.postData.contents) : '';
    if (!rawBody) {
      return jsonOut_({ ok: false, errorCode: 'EMPTY_BODY', message: 'Request body rỗng.' });
    }

    var req;
    try {
      req = JSON.parse(rawBody);
    } catch (parseErr) {
      return jsonOut_({ ok: false, errorCode: 'INVALID_JSON', message: 'Body không phải JSON hợp lệ.' });
    }

    var secret = PropertiesService.getScriptProperties().getProperty('BRIDGE_SECRET');
    if (!secret) {
      return jsonOut_({
        ok: false,
        errorCode: 'MISSING_BRIDGE_SECRET',
        message: 'Chưa cấu hình BRIDGE_SECRET trong Script Properties.',
      });
    }

    var action = String(req.action || '');
    var ts = Number(req.ts);
    var nonce = String(req.nonce || '');
    var payloadText = typeof req.payloadText === 'string' ? req.payloadText : '';
    var sig = String(req.sig || '').toLowerCase();

    if (!action || !isFinite(ts) || !nonce || !sig) {
      return jsonOut_({ ok: false, errorCode: 'BAD_REQUEST', message: 'Thiếu action, ts, nonce hoặc sig.' });
    }

    var nowSec = Math.floor(Date.now() / 1000);
    if (Math.abs(nowSec - ts) > MAX_CLOCK_SKEW_SEC) {
      return jsonOut_({
        ok: false,
        errorCode: 'TIMESTAMP_EXPIRED',
        message: 'Chênh lệch thời gian vượt quá 300 giây.',
      });
    }

    var signingInput = action + '.' + String(ts) + '.' + nonce + '.' + payloadText;
    var expectedSig = computeHmacHex_(signingInput, secret);
    if (!timingSafeEqualHex_(sig, expectedSig)) {
      return jsonOut_({
        ok: false,
        errorCode: 'UNAUTHORIZED',
        message: 'Chữ ký HMAC-SHA256 không hợp lệ.',
      });
    }

    var cache = CacheService.getScriptCache();
    var nonceKey = 'punedu_nonce_' + nonce;
    if (cache.get(nonceKey)) {
      return jsonOut_({
        ok: false,
        errorCode: 'REPLAY_DETECTED',
        message: 'Nonce đã được sử dụng.',
      });
    }
    cache.put(nonceKey, '1', NONCE_TTL_SEC);

    if (action === 'ping') {
      return handlePing_();
    }
    if (action === 'read') {
      return handleRead_();
    }
    if (action === 'write') {
      return handleWrite_(payloadText, Boolean(req.force));
    }
    if (action === 'list_backups') {
      return handleListBackups_();
    }
    if (action === 'create_backup') {
      return handleCreateBackup_(payloadText);
    }
    if (action === 'restore_backup') {
      var backupFileId = String(req.backupFileId || '');
      if (!backupFileId && payloadText) {
        try {
          var parsedPayload = JSON.parse(payloadText);
          backupFileId = String(parsedPayload.backupFileId || '');
        } catch (ignore) {}
      }
      return handleRestoreBackup_(backupFileId);
    }

    return jsonOut_({ ok: false, errorCode: 'UNKNOWN_ACTION', message: 'Action không được hỗ trợ: ' + action });
  } catch (err) {
    return jsonOut_({
      ok: false,
      errorCode: 'INTERNAL_ERROR',
      message: err && err.message ? String(err.message) : String(err),
    });
  }
}

function handlePing_() {
  var layout = ensureFolderLayout_();
  var dbFile = findPrimaryFile_(layout.rootFolder);
  var revision = null;
  var updatedAt = null;
  if (dbFile) {
    try {
      var meta = JSON.parse(dbFile.getBlob().getDataAsString('UTF-8'));
      revision = typeof meta.revision === 'number' ? meta.revision : null;
      updatedAt = meta.updatedAt || null;
    } catch (ignore) {}
  }
  return jsonOut_({
    ok: true,
    action: 'ping',
    folderName: layout.rootFolder.getName(),
    folderId: layout.rootFolder.getId(),
    hasPrimaryFile: Boolean(dbFile),
    revision: revision,
    updatedAt: updatedAt,
    serverTime: new Date().toISOString(),
  });
}

function handleRead_() {
  var layout = ensureFolderLayout_();
  var dbFile = findPrimaryFile_(layout.rootFolder);
  if (!dbFile) {
    return jsonOut_({
      ok: true,
      action: 'read',
      exists: false,
      payloadText: '',
      revision: 0,
      updatedAt: null,
    });
  }

  var content = dbFile.getBlob().getDataAsString('UTF-8');
  var revision = 0;
  var updatedAt = null;
  try {
    var parsed = JSON.parse(content);
    revision = typeof parsed.revision === 'number' ? parsed.revision : 0;
    updatedAt = parsed.updatedAt || null;
  } catch (ignore) {}

  return jsonOut_({
    ok: true,
    action: 'read',
    exists: true,
    fileId: dbFile.getId(),
    revision: revision,
    updatedAt: updatedAt,
    payloadText: content,
  });
}

function handleWrite_(payloadText, force) {
  if (!payloadText) {
    return jsonOut_({ ok: false, errorCode: 'INVALID_PAYLOAD', message: 'payloadText rỗng.' });
  }

  var incoming;
  try {
    incoming = JSON.parse(payloadText);
  } catch (err) {
    return jsonOut_({ ok: false, errorCode: 'INVALID_PAYLOAD', message: 'payloadText không phải JSON.' });
  }

  if (typeof incoming.revision !== 'number' || !incoming.checksumSha256 || !incoming.state) {
    return jsonOut_({
      ok: false,
      errorCode: 'INVALID_PAYLOAD',
      message: 'Thiếu revision, checksumSha256 hoặc state trong envelope.',
    });
  }

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    return jsonOut_({
      ok: false,
      errorCode: 'LOCK_TIMEOUT',
      message: 'Hệ thống đang bận ghi dữ liệu, vui lòng thử lại.',
    });
  }

  try {
    var layout = ensureFolderLayout_();
    var dbFile = findPrimaryFile_(layout.rootFolder);

    if (dbFile && !force) {
      try {
        var current = JSON.parse(dbFile.getBlob().getDataAsString('UTF-8'));
        var currentRev = typeof current.revision === 'number' ? current.revision : 0;
        var currentHash = String(current.checksumSha256 || '');

        if (incoming.revision < currentRev) {
          return jsonOut_({
            ok: false,
            errorCode: 'STALE_REVISION',
            serverRevision: currentRev,
            message: 'Dữ liệu trên Drive mới hơn (' + currentRev + ' > ' + incoming.revision + ').',
          });
        }
        if (incoming.revision === currentRev && currentHash && currentHash === String(incoming.checksumSha256)) {
          return jsonOut_({
            ok: true,
            action: 'write',
            idempotent: true,
            revision: incoming.revision,
            updatedAt: incoming.updatedAt || current.updatedAt || new Date().toISOString(),
            fileId: dbFile.getId(),
          });
        }
      } catch (ignore) {}
    }

    if (dbFile) {
      dbFile.setContent(payloadText);
    } else {
      dbFile = layout.rootFolder.createFile(PRIMARY_FILE_NAME, payloadText, MimeType.PLAIN_TEXT);
      PropertiesService.getScriptProperties().setProperty('DB_FILE_ID', dbFile.getId());
    }

    var backupName = upsertDailyBackup_(layout.backupFolder, payloadText);
    cleanupOldBackupsIfNeeded_(layout.backupFolder);

    return jsonOut_({
      ok: true,
      action: 'write',
      idempotent: false,
      fileId: dbFile.getId(),
      revision: incoming.revision,
      updatedAt: incoming.updatedAt || new Date().toISOString(),
      backupFile: backupName,
    });
  } finally {
    lock.releaseLock();
  }
}

function handleListBackups_() {
  var layout = ensureFolderLayout_();
  var files = layout.backupFolder.getFiles();
  var list = [];
  while (files.hasNext()) {
    var f = files.next();
    if (f.isTrashed()) continue;
    list.push({
      id: f.getId(),
      name: f.getName(),
      sizeBytes: f.getSize(),
      updatedAt: f.getLastUpdated().toISOString(),
      createdAt: f.getDateCreated().toISOString(),
    });
  }
  list.sort(function (a, b) {
    return b.updatedAt.localeCompare(a.updatedAt);
  });
  return jsonOut_({
    ok: true,
    action: 'list_backups',
    backups: list.slice(0, 30),
  });
}

function handleCreateBackup_(payloadText) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    return jsonOut_({ ok: false, errorCode: 'LOCK_TIMEOUT', message: 'Không thể lấy lock backup.' });
  }
  try {
    var layout = ensureFolderLayout_();
    var content = payloadText;
    if (!content) {
      var dbFile = findPrimaryFile_(layout.rootFolder);
      if (!dbFile) {
        return jsonOut_({ ok: false, errorCode: 'NOT_FOUND', message: 'Chưa có file CSDL chính trên Drive.' });
      }
      content = dbFile.getBlob().getDataAsString('UTF-8');
    }
    var stamp = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyyMMdd-HHmmss');
    var name = 'educonnect-manual-' + stamp + '.json';
    var created = layout.backupFolder.createFile(name, content, MimeType.PLAIN_TEXT);
    return jsonOut_({
      ok: true,
      action: 'create_backup',
      backup: {
        id: created.getId(),
        name: created.getName(),
        sizeBytes: created.getSize(),
        updatedAt: created.getLastUpdated().toISOString(),
        createdAt: created.getDateCreated().toISOString(),
      },
    });
  } finally {
    lock.releaseLock();
  }
}

function handleRestoreBackup_(backupFileId) {
  if (!backupFileId) {
    return jsonOut_({ ok: false, errorCode: 'BAD_REQUEST', message: 'Thiếu backupFileId.' });
  }
  var layout = ensureFolderLayout_();
  var targetBackupId = layout.backupFolder.getId();

  var file;
  try {
    file = DriveApp.getFileById(backupFileId);
  } catch (err) {
    return jsonOut_({ ok: false, errorCode: 'NOT_FOUND', message: 'Không tìm thấy file backup.' });
  }
  if (!file || file.isTrashed()) {
    return jsonOut_({ ok: false, errorCode: 'NOT_FOUND', message: 'File backup không tồn tại hoặc đã bị xóa.' });
  }

  // Chỉ cho phép khôi phục file nằm trực tiếp trong thư mục backups của PunEdu_Database
  var parents = file.getParents();
  var belongsToBackups = false;
  while (parents.hasNext()) {
    if (parents.next().getId() === targetBackupId) {
      belongsToBackups = true;
      break;
    }
  }
  if (!belongsToBackups) {
    return jsonOut_({
      ok: false,
      errorCode: 'FORBIDDEN_FILE',
      message: 'File không thuộc thư mục backup hợp lệ.',
    });
  }

  return jsonOut_({
    ok: true,
    action: 'restore_backup',
    backupFileId: file.getId(),
    backupName: file.getName(),
    payloadText: file.getBlob().getDataAsString('UTF-8'),
  });
}

function ensureFolderLayout_() {
  var props = PropertiesService.getScriptProperties();
  var rootFolder = getFolderByIdSafe_(props.getProperty('FOLDER_ID'));
  if (!rootFolder) {
    var found = DriveApp.getFoldersByName(FOLDER_NAME);
    while (found.hasNext()) {
      var candidate = found.next();
      if (!candidate.isTrashed()) {
        rootFolder = candidate;
        break;
      }
    }
    if (!rootFolder) {
      rootFolder = DriveApp.createFolder(FOLDER_NAME);
    }
    props.setProperty('FOLDER_ID', rootFolder.getId());
  }

  var backupFolder = getFolderByIdSafe_(props.getProperty('BACKUP_FOLDER_ID'));
  if (!backupFolder) {
    var sub = rootFolder.getFoldersByName(BACKUP_FOLDER_NAME);
    while (sub.hasNext()) {
      var subCand = sub.next();
      if (!subCand.isTrashed()) {
        backupFolder = subCand;
        break;
      }
    }
    if (!backupFolder) {
      backupFolder = rootFolder.createFolder(BACKUP_FOLDER_NAME);
    }
    props.setProperty('BACKUP_FOLDER_ID', backupFolder.getId());
  }

  return { rootFolder: rootFolder, backupFolder: backupFolder };
}

function getFolderByIdSafe_(id) {
  if (!id) return null;
  try {
    var folder = DriveApp.getFolderById(id);
    return folder && !folder.isTrashed() ? folder : null;
  } catch (err) {
    return null;
  }
}

function findPrimaryFile_(rootFolder) {
  var props = PropertiesService.getScriptProperties();
  var cachedId = props.getProperty('DB_FILE_ID');
  if (cachedId) {
    try {
      var f = DriveApp.getFileById(cachedId);
      if (f && !f.isTrashed()) return f;
    } catch (ignore) {}
  }

  var files = rootFolder.getFilesByName(PRIMARY_FILE_NAME);
  while (files.hasNext()) {
    var cand = files.next();
    if (!cand.isTrashed()) {
      props.setProperty('DB_FILE_ID', cand.getId());
      return cand;
    }
  }
  return null;
}

function upsertDailyBackup_(backupFolder, payloadText) {
  var dateStr = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  var name = 'educonnect-' + dateStr + '.json';
  var existing = backupFolder.getFilesByName(name);
  while (existing.hasNext()) {
    var f = existing.next();
    if (!f.isTrashed()) {
      f.setContent(payloadText);
      return name;
    }
  }
  backupFolder.createFile(name, payloadText, MimeType.PLAIN_TEXT);
  return name;
}

function cleanupOldBackupsIfNeeded_(backupFolder) {
  var props = PropertiesService.getScriptProperties();
  var todayStr = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  if (props.getProperty('LAST_CLEANUP_DATE') === todayStr) {
    return;
  }
  props.setProperty('LAST_CLEANUP_DATE', todayStr);

  var cutoffMs = Date.now() - BACKUP_RETENTION_DAYS * 86400 * 1000;
  var files = backupFolder.getFiles();
  var regex = /^educonnect-(\d{4}-\d{2}-\d{2})\.json$/;
  while (files.hasNext()) {
    var f = files.next();
    if (f.isTrashed()) continue;
    var match = regex.exec(f.getName());
    if (match) {
      var fileMs = Date.parse(match[1] + 'T00:00:00+07:00');
      if (!isNaN(fileMs) && fileMs < cutoffMs) {
        f.setTrashed(true);
      }
    }
  }
}

function computeHmacHex_(input, secret) {
  var rawBytes = Utilities.computeHmacSha256Signature(input, secret, Utilities.Charset.UTF_8);
  var hex = '';
  for (var i = 0; i < rawBytes.length; i++) {
    var b = rawBytes[i];
    if (b < 0) b += 256;
    hex += ('0' + b.toString(16)).slice(-2);
  }
  return hex;
}

function timingSafeEqualHex_(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  var diff = 0;
  for (var i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
