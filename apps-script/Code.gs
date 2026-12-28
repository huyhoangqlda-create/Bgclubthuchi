/**
 * QUỸ BG CLUB - Google Sheet + Apps Script
 * Ai có link đều xem được. Muốn ghi, sửa, xoá phải nhập mã thủ quỹ.
 * Hàm có dấu _ ở cuối là hàm nội bộ, trang web không gọi được.
 */
var DM_THU = ['Đóng quỹ', 'Xé vé', 'Tài trợ', 'Thu khác', 'Số dư đầu kỳ'];
var DM_CHI = ['Tiền sân', 'Bóng, dụng cụ', 'Nước uống', 'Giải đấu', 'Liên hoan', 'Thăm hỏi', 'Chi khác'];
var LOAI = { 'in': 'Thu', out: 'Chi' };
var QUY = { clb: 'Quỹ CLB', xeve: 'Xé vé' };
var TTHAI = { 'in': 'Tham gia', out: 'Nghỉ', '': 'Chưa rõ' };

// Mỗi cột: [trường, tiêu đề, kiểu, độ rộng, bảng giá trị hoặc bảng liên kết]
// Kiểu: t chữ, n số, d ngày, b đang/nghỉ, m chọn từ danh sách, r tên lấy theo mã đứng ngay trước
var BANG = {
  members: { ten: 'ThanhVien', cot: [['id', 'Mã', 't', 90], ['name', 'Họ tên', 't', 220], ['active', 'Trạng thái', 'b', 130], ['note', 'Ghi chú', 't', 280]] },
  periods: { ten: 'KyDong', cot: [['id', 'Mã', 't', 90], ['name', 'Tên kỳ', 't', 160], ['from', 'Từ tháng', 't', 100], ['months', 'Số tháng', 'n', 90], ['due', 'Hạn đóng', 'd', 110], ['fee', 'Mức đóng/người/kỳ', 'n', 170], ['court', 'Tiền sân cả kỳ', 'n', 130], ['people', 'Số người dự tính', 'n', 140], ['use', 'Trích quỹ bù', 'n', 120], ['note', 'Ghi chú', 't', 300]] },
  joins: { ten: 'ThamGia', cot: [['id', 'Mã', 't', 90], ['period', 'Mã kỳ', 't', 90], ['_p', 'Kỳ', 'r', 160, 'periods'], ['member', 'Mã thành viên', 't', 90], ['_m', 'Thành viên', 'r', 220, 'members'], ['status', 'Trạng thái', 'm', 130, TTHAI], ['due', 'Mức riêng cả kỳ', 'n', 140]] },
  tx: { ten: 'GiaoDich', cot: [['id', 'Mã', 't', 90], ['date', 'Ngày', 'd', 110], ['type', 'Loại', 'm', 80, LOAI], ['cat', 'Danh mục', 't', 140], ['fund', 'Quỹ', 'm', 100, QUY], ['amount', 'Số tiền', 'n', 130], ['member', 'Mã thành viên', 't', 90], ['_m', 'Thành viên', 'r', 200, 'members'], ['period', 'Mã kỳ', 't', 90], ['_p', 'Kỳ', 'r', 130, 'periods'], ['qty', 'Số lượt', 'n', 80], ['price', 'Giá một lượt', 'n', 110], ['note', 'Ghi chú', 't', 300], ['at', 'Tạo lúc', 'n', 90]] }
};
var AN = ['id', 'member', 'period', 'at'];
var NAVY = '#14283f', CHU = '#1f2a37', VACH = '#f7f9fb', PHONG = 'Be Vietnam Pro';

/* ---------- Trang web ---------- */
function doGet() {
  try {
    return HtmlService.createHtmlOutputFromFile('Index')
      .setTitle('Quỹ BG CLUB')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1');
  } catch (e) {
    // Không có tệp Index: Apps Script chỉ làm kho dữ liệu cho trang trên Netlify
    return ContentService.createTextOutput('Kho dữ liệu Quỹ BG CLUB đang hoạt động.');
  }
}

/** Trang trên Netlify gọi vào đây. Chỉ ba việc dưới đây được phép. */
function doPost(e) {
  var kq;
  try {
    var y = JSON.parse(e.postData.contents);
    if (y.viec === 'layDuLieu') kq = layDuLieu();
    else if (y.viec === 'dangNhap') kq = dangNhap(y.ts[0]);
    else if (y.viec === 'ghi') kq = ghi(y.ts[0], y.ts[1]);
    else kq = { loi: 'Yêu cầu không hợp lệ.' };
  } catch (loi) {
    console.error(loi);
    kq = { loi: loi.message || 'Máy chủ gặp lỗi.' };
  }
  return ContentService.createTextOutput(JSON.stringify(kq)).setMimeType(ContentService.MimeType.JSON);
}

function layDuLieu() {
  var d = docHet_();
  d.theoKy = true; // mức đóng tính cho cả kỳ
  return d;
}

function dangNhap(ma) {
  var p = PropertiesService.getScriptProperties(), dung = p.getProperty('MA');
  if (!dung) return { loi: 'Chưa đặt mã thủ quỹ. Mở Google Sheet, chọn menu BG CLUB rồi "Đổi mã thủ quỹ".' };
  var c = CacheService.getScriptCache(), sai = Number(c.get('sai') || 0);
  if (sai >= 8) return { loi: 'Nhập sai quá nhiều lần. Hãy thử lại sau 10 phút.' };
  if (bam_(String(ma || '')) !== dung) {
    c.put('sai', String(sai + 1), 600);
    return { loi: 'Mã chưa đúng.' };
  }
  var han = Date.now() + 30 * 864e5;
  return { the: han + '.' + ky_(han) };
}

/** lenh: [{bang, id, dl}] để lưu, [{bang, id, xoa: true}] để xoá */
function ghi(the, lenh) {
  if (!hopLe_(the)) return { loi: 'Phiên thủ quỹ đã hết hạn, hãy nhập lại mã.', hetPhien: true };
  if (!Array.isArray(lenh) || !lenh.length || lenh.length > 200) return { loi: 'Yêu cầu không hợp lệ.' };
  var khoa = LockService.getScriptLock();
  if (!khoa.tryLock(20000)) return { loi: 'Đang có người khác ghi sổ, hãy thử lại.' };
  try {
    var d = docHet_(true), viec = [];
    // Kiểm tra tất cả trước, rồi mới ghi
    for (var i = 0; i < lenh.length; i++) {
      var l = lenh[i] || {};
      if (!Object.prototype.hasOwnProperty.call(BANG, l.bang) || !/^[\w-]{1,120}$/.test(String(l.id || ''))) return { loi: 'Yêu cầu không hợp lệ.' };
      if (l.xoa) {
        var f = { members: 'member', periods: 'period' }[l.bang];
        if (f && d.tx.some(function (t) { return t[f] === l.id; })) return { loi: 'Mục này đã có khoản đóng nên không xoá được.' };
        viec.push({ bang: l.bang, id: l.id, xoa: true });
      } else {
        var k = kiemTra_(l.bang, l.dl || {}, l.id);
        if (k.loi) return k;
        viec.push({ bang: l.bang, id: l.id, dl: k.dl });
      }
    }
    viec.forEach(function (v) {
      var cu = d[v.bang].filter(function (x) { return x.id === v.id; })[0];
      if (v.xoa) {
        xoaDong_(v.bang, v.id);
        d[v.bang] = d[v.bang].filter(function (x) { return x.id !== v.id; });
      } else {
        if (cu) d[v.bang][d[v.bang].indexOf(cu)] = v.dl; else d[v.bang].push(v.dl);
        ghiDong_(v.bang, v.dl, d);
        if (cu && (v.bang === 'members' || v.bang === 'periods') && cu.name !== v.dl.name) doiTen_(v.bang, v.id, v.dl.name);
      }
      nhatKy_(v.xoa ? 'Xoá' : cu ? 'Sửa' : 'Thêm', v.bang, cu, v.dl);
    });
    SpreadsheetApp.flush();
    var kq = docHet_(true);
    kq.theoKy = true;
    return { dl: kq };
  } catch (e) {
    console.error(e);
    return { loi: 'Chưa lưu được vào Google Sheet: ' + e.message };
  } finally {
    khoa.releaseLock();
  }
}

/* ---------- Kiểm tra dữ liệu ---------- */
function kiemTra_(bang, x, id) {
  var chu = function (v, n) { return String(v == null ? '' : v).trim().slice(0, n || 300); };
  var so = function (v) { v = Number(v); return isFinite(v) && v >= 0 && v < 1e12 ? Math.round(v) : 0; };
  var ngay = function (v) { return /^\d{4}-\d\d-\d\d$/.test(v) ? v : ''; };
  var loi = function (m) { return { loi: m }; }, o;
  if (bang === 'members') {
    o = { id: id, name: chu(x.name, 80), active: x.active !== false, note: chu(x.note) };
    if (!o.name) return loi('Thiếu họ tên.');
  } else if (bang === 'periods') {
    o = { id: id, name: chu(x.name, 80), from: chu(x.from, 7), months: so(x.months), due: ngay(x.due), fee: so(x.fee), court: so(x.court), people: so(x.people), use: so(x.use), note: chu(x.note) };
    if (!o.name || !/^\d{4}-(0[1-9]|1[0-2])$/.test(o.from) || o.months < 1 || o.months > 24) return loi('Thông tin kỳ đóng chưa đúng.');
  } else if (bang === 'joins') {
    o = { id: id, period: chu(x.period, 120), member: chu(x.member, 120), status: TTHAI[x.status] ? x.status : '', due: x.due == null || x.due === '' ? null : so(x.due) };
    if (!o.period || !o.member) return loi('Thiếu kỳ hoặc thành viên.');
  } else {
    o = { id: id, date: ngay(x.date), type: x.type, cat: chu(x.cat, 60), fund: QUY[x.fund] ? x.fund : 'clb', amount: so(x.amount), member: chu(x.member, 120), period: chu(x.period, 120), qty: so(x.qty) || null, price: so(x.price) || null, note: chu(x.note), at: so(x.at) || Date.now() };
    if (!LOAI[o.type]) return loi('Chưa chọn thu hay chi.');
    if ((o.type === 'in' ? DM_THU : DM_CHI).indexOf(o.cat) < 0) return loi('Danh mục chưa đúng.');
    if (!o.date) return loi('Thiếu ngày.');
    if (!o.amount) return loi('Số tiền phải lớn hơn 0.');
  }
  return { dl: o };
}

/* ---------- Đọc, ghi Google Sheet ---------- */
function ss_() { return SpreadsheetApp.getActiveSpreadsheet(); }
function sh_(bang) {
  var s = ss_().getSheetByName(BANG[bang].ten);
  if (!s) throw new Error('Chưa cài đặt. Mở Google Sheet, chọn menu BG CLUB rồi "Cài đặt lần đầu".');
  return s;
}

/** Sổ tạo từ bản cũ ghi mức đóng theo tháng: đổi một lần sang mức cả kỳ. */
function nangCap_(dangKhoa) {
  var s = ss_().getSheetByName('KyDong'), cu = 'Mức đóng/người/tháng';
  if (!s || s.getRange(1, 6).getValue() !== cu) return;
  var khoa = dangKhoa ? null : LockService.getScriptLock();
  if (khoa && !khoa.tryLock(20000)) throw new Error('Sổ quỹ đang được cập nhật, hãy tải lại trang sau ít giây.');
  try {
    if (s.getRange(1, 6).getValue() !== cu) return;
    var n = s.getLastRow() - 1;
    if (n > 0) {
      var v = s.getRange(2, 4, n, 3).getValues();
      s.getRange(2, 6, n, 1).setValues(v.map(function (r) { return [r[2] === '' ? '' : Number(r[2]) * (Number(r[0]) || 1)]; }));
    }
    s.getRange(1, 6).setValue('Mức đóng/người/kỳ');
    SpreadsheetApp.flush();
  } finally { if (khoa) khoa.releaseLock(); }
}

function docHet_(dangKhoa) {
  nangCap_(dangKhoa);
  var d = {}, thieu = [], mui = ss_().getSpreadsheetTimeZone();
  ['members', 'periods', 'joins', 'tx'].forEach(function (bang) {
    var cot = BANG[bang].cot, s = sh_(bang), n = s.getLastRow() - 1;
    var v = n > 0 ? s.getRange(2, 1, n, cot.length).getValues() : [];
    d[bang] = [];
    v.forEach(function (r, i) {
      if (r.every(function (x) { return x === '' || x === null; })) return;
      var o = giaiMa_(cot, r, d, mui);
      // Dòng gõ tay chưa đủ thông tin thì bỏ qua, không tính vào quỹ
      if (bang === 'tx' ? !(o.amount > 0 && o.date) : bang === 'joins' ? !(o.period && o.member) : !o.name) return;
      if (bang === 'periods' && !(/^\d{4}-\d\d$/.test(o.from) && o.months >= 1)) return;
      if (bang === 'tx' && !o.type) o.type = DM_CHI.indexOf(o.cat) >= 0 ? 'out' : 'in';
      if (bang === 'tx' && !o.fund) o.fund = o.cat === 'Xé vé' ? 'xeve' : 'clb';
      if (!o.id) { thieu.push([bang, i + 2, o]); o.id = Utilities.getUuid(); }
      d[bang].push(o);
    });
  });
  // Dòng gõ thẳng vào Sheet: tự cấp mã
  if (thieu.length) {
    var khoa = dangKhoa ? null : LockService.getScriptLock();
    if (khoa && !khoa.tryLock(5000)) return d;
    try {
      thieu.forEach(function (t) {
        var o = t[2], s = sh_(t[0]), cu = s.getRange(t[1], 1).getValue();
        if (cu) o.id = String(cu); else if (dangKhoa || khopDong_(s, t[0], t[1], o, d, mui)) datDong_(s, t[0], t[1], o, d);
      });
      SpreadsheetApp.flush();
    } finally { if (khoa) khoa.releaseLock(); }
  }
  return d;
}
// Chắc chắn dòng chưa bị dời chỗ từ lúc đọc
function khopDong_(s, bang, dong, o, d, mui) {
  var r = giaiMa_(BANG[bang].cot, s.getRange(dong, 1, 1, BANG[bang].cot.length).getValues()[0], d, mui);
  return bang === 'tx' ? r.amount === o.amount && r.date === o.date && r.note === o.note : bang === 'joins' ? r.member === o.member && r.period === o.period : r.name === o.name;
}

function giaiMa_(cot, r, d, mui) {
  var o = {};
  cot.forEach(function (c, i) {
    var v = r[i], k = c[0];
    if (c[2] === 't') o[k] = v instanceof Date ? Utilities.formatDate(v, mui, k === 'from' ? 'yyyy-MM' : 'dd/MM/yyyy') : String(v).trim();
    else if (c[2] === 'n') o[k] = v === '' ? null : Number(v) || 0;
    else if (c[2] === 'd') o[k] = ngayChu_(v, mui);
    else if (c[2] === 'b') o[k] = String(v).trim() !== 'Đã nghỉ';
    else if (c[2] === 'm') { o[k] = ''; Object.keys(c[4]).forEach(function (m) { if (c[4][m] === String(v).trim()) o[k] = m; }); }
    else if (v !== '') {
      // Tên gõ tay khớp đúng một người/kỳ thì lấy theo tên
      var t = d[c[4]].filter(function (x) { return x.name === String(v).trim(); });
      if (t.length === 1) o[cot[i - 1][0]] = t[0].id;
    }
  });
  return o;
}
function ngayChu_(v, mui) {
  if (v instanceof Date) return Utilities.formatDate(v, mui, 'yyyy-MM-dd');
  var m = String(v).trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  return m ? m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) : '';
}
// Chữ bắt đầu bằng = + - @ không được hiểu thành công thức
function sach_(v) { v = String(v == null ? '' : v); return /^[=+\-@']/.test(v) ? "'" + v : v; }

function maHoa_(cot, o, d) {
  var mui = ss_().getSpreadsheetTimeZone();
  return cot.map(function (c, i) {
    var v = o[c[0]];
    if (c[2] === 'n') return v == null ? '' : v;
    if (c[2] === 'd') return v ? Utilities.parseDate(v, mui, 'yyyy-MM-dd') : '';
    if (c[2] === 'b') return v === false ? 'Đã nghỉ' : 'Đang sinh hoạt';
    if (c[2] === 'm') return c[4][v] || '';
    if (c[2] === 'r') { var t = d[c[4]].filter(function (x) { return x.id === o[cot[i - 1][0]]; })[0]; return t ? sach_(t.name) : ''; }
    return sach_(v);
  });
}
function dangSo_(c) { return c[2] === 'n' ? (c[0] === 'at' ? '0' : '#,##0') : c[2] === 'd' ? 'dd/mm/yyyy' : '@'; }
function datDong_(s, bang, dong, o, d) {
  var cot = BANG[bang].cot, r = s.getRange(dong, 1, 1, cot.length);
  r.setNumberFormats([cot.map(dangSo_)]);
  r.setValues([maHoa_(cot, o, d)]);
}
function timDong_(s, id) {
  var n = s.getLastRow() - 1;
  if (n < 1) return 0;
  var v = s.getRange(2, 1, n, 1).getValues();
  for (var i = 0; i < v.length; i++) if (String(v[i][0]) === id) return i + 2;
  return 0;
}
function ghiDong_(bang, o, d) {
  var s = sh_(bang), dong = timDong_(s, o.id) || s.getLastRow() + 1;
  if (dong > s.getMaxRows()) s.insertRowsAfter(s.getMaxRows(), 200);
  datDong_(s, bang, dong, o, d);
}
function xoaDong_(bang, id) {
  var s = sh_(bang), dong = timDong_(s, id);
  if (dong) s.deleteRow(dong);
}
function doiTen_(bang, id, ten) {
  ['joins', 'tx'].forEach(function (b) {
    var s = sh_(b), n = s.getLastRow() - 1;
    if (n < 1) return;
    BANG[b].cot.forEach(function (c, i) {
      if (c[2] !== 'r' || c[4] !== bang) return;
      s.getRange(2, i, n, 1).getValues().forEach(function (r, k) { if (String(r[0]) === id) s.getRange(k + 2, i + 1).setValue(sach_(ten)); });
    });
  });
}
function nhatKy_(viec, bang, cu, moi) {
  var s = ss_().getSheetByName('NhatKy');
  if (s) s.appendRow([new Date(), viec, BANG[bang].ten, cu ? "'" + JSON.stringify(cu) : '', moi ? "'" + JSON.stringify(moi) : '']);
}

/* ---------- Mã thủ quỹ ---------- */
function hex_(b) { return b.map(function (x) { return ('0' + (x & 255).toString(16)).slice(-2); }).join(''); }
function muoi_() {
  var p = PropertiesService.getScriptProperties(), m = p.getProperty('MUOI');
  if (!m) { m = Utilities.getUuid() + Utilities.getUuid(); p.setProperty('MUOI', m); }
  return m;
}
function bam_(ma) { return hex_(Utilities.computeHmacSha256Signature('ma:' + ma, muoi_(), Utilities.Charset.UTF_8)); }
function ky_(han) { return hex_(Utilities.computeHmacSha256Signature('the:' + han + ':' + PropertiesService.getScriptProperties().getProperty('MA'), muoi_(), Utilities.Charset.UTF_8)); }
function hopLe_(the) {
  var m = String(the || '').match(/^(\d{13})\.([0-9a-f]{64})$/);
  return !!m && !!PropertiesService.getScriptProperties().getProperty('MA') && Number(m[1]) > Date.now() && ky_(m[1]) === m[2];
}

/* ---------- Menu trong Google Sheet ---------- */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('BG CLUB')
    .addItem('Cài đặt lần đầu', 'caiDat')
    .addItem('Đổi mã thủ quỹ', 'doiMa')
    .addToUi();
}

function doiMa() {
  var ui = SpreadsheetApp.getUi(); // chỉ chạy được trong Google Sheet
  var r = ui.prompt('Mã thủ quỹ', 'Nhập mã mới, ít nhất 6 ký tự. Ai có mã này đều ghi, sửa, xoá được sổ quỹ.', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var ma = r.getResponseText();
  if (ma.length < 6) { ui.alert('Mã cần ít nhất 6 ký tự. Mã cũ vẫn giữ nguyên.'); return; }
  PropertiesService.getScriptProperties().setProperty('MA', bam_(ma));
  CacheService.getScriptCache().remove('sai');
  ui.alert('Đã đặt mã thủ quỹ. Các máy đăng nhập bằng mã cũ sẽ phải nhập lại.');
}

/** Chạy lại nhiều lần cũng không mất dữ liệu đã có. */
function caiDat() {
  var ui = SpreadsheetApp.getUi(), ss = ss_();
  ss.setSpreadsheetTimeZone('Asia/Ho_Chi_Minh');
  nangCap_();
  var moi = {};
  Object.keys(BANG).forEach(function (b) {
    var s = ss.getSheetByName(BANG[b].ten);
    if (!s) { s = ss.insertSheet(BANG[b].ten); moi[b] = true; }
    trangTri_(s, BANG[b].cot);
  });
  if (!ss.getSheetByName('NhatKy')) trangTri_(ss.insertSheet('NhatKy'), [['', 'Thời gian', 'dt', 150], ['', 'Việc', 't', 80], ['', 'Bảng', 't', 110], ['', 'Trước', 't', 420], ['', 'Sau', 't', 420]]);
  chon_('members', 'active', ['Đang sinh hoạt', 'Đã nghỉ']);
  chon_('joins', 'status', ['Tham gia', 'Nghỉ', 'Chưa rõ']);
  chon_('tx', 'type', ['Thu', 'Chi']);
  chon_('tx', 'fund', ['Quỹ CLB', 'Xé vé']);
  chon_('tx', 'cat', DM_THU.concat(DM_CHI));
  if (moi.members && moi.periods && moi.joins && moi.tx) {
    var g = duLieuDau_();
    Object.keys(g).forEach(function (b) { g[b].forEach(function (o) { ghiDong_(b, o, g); }); });
  }
  tongHop_(ss);
  ss.getSheets().forEach(function (s) { if (/^(Trang tính|Sheet) ?1$/.test(s.getName()) && !s.getLastRow()) ss.deleteSheet(s); });
  SpreadsheetApp.flush();
  if (!PropertiesService.getScriptProperties().getProperty('MA')) doiMa();
  ui.alert('Cài đặt xong. Bước tiếp theo: mở Apps Script, chọn Triển khai để lấy link web app.');
}

function chon_(bang, truong, ds) {
  var cot = BANG[bang].cot.map(function (c) { return c[0]; }).indexOf(truong) + 1, s = sh_(bang);
  s.getRange(2, cot, s.getMaxRows() - 1, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(ds, true).setAllowInvalid(false).build());
}

function trangTri_(s, cot) {
  var n = s.getMaxRows();
  s.getRange(1, 1, 1, cot.length).setNumberFormat('@').setValues([cot.map(function (c) { return c[1]; })])
    .setBackground(NAVY).setFontColor('#ffffff').setFontWeight('bold').setVerticalAlignment('middle').setWrap(true);
  s.setFrozenRows(1);
  s.setRowHeight(1, 34);
  s.setHiddenGridlines(true);
  s.getRange(1, 1, n, cot.length).setFontFamily(PHONG).setFontSize(10);
  s.getRange(2, 1, n - 1, cot.length).setFontColor(CHU).setVerticalAlignment('middle');
  cot.forEach(function (c, i) {
    s.setColumnWidth(i + 1, c[3]);
    s.getRange(1, i + 1, n, 1).setHorizontalAlignment(c[2] === 'n' ? 'right' : c[2] === 'd' || c[2] === 'dt' ? 'center' : 'left');
    s.getRange(2, i + 1, n - 1, 1).setNumberFormat(c[2] === 'dt' ? 'dd/mm/yyyy hh:mm' : dangSo_(c));
    if (AN.indexOf(c[0]) >= 0) s.hideColumns(i + 1);
  });
  if (!s.getBandings().length) {
    s.getRange(2, 1, n - 1, cot.length).applyRowBanding(SpreadsheetApp.BandingTheme.LIGHT_GREY, false, false)
      .setFirstRowColor('#ffffff').setSecondRowColor(VACH);
  }
}

function tongHop_(ss) {
  var s = ss.getSheetByName('TongHop') || ss.insertSheet('TongHop', 0);
  // SUMPRODUCT một tham số nên không phụ thuộc dấu phẩy hay chấm phẩy của Sheet
  var f = function (loai, quy) { return '=SUMPRODUCT((GiaoDich!C2:C="' + loai + '")*(GiaoDich!E2:E="' + quy + '")*GiaoDich!F2:F)'; };
  s.getRange('A1').setValue('QUỸ BG CLUB').setFontSize(16).setFontWeight('bold').setFontColor(NAVY);
  s.getRange('A3:D3').setValues([['Quỹ', 'Tổng thu', 'Tổng chi', 'Số dư']]).setBackground(NAVY).setFontColor('#ffffff').setFontWeight('bold');
  s.getRange('A4:A6').setValues([['Quỹ CLB'], ['Xé vé'], ['Tổng cộng']]);
  s.getRange('B4:D6').setFormulas([
    [f('Thu', 'Quỹ CLB'), f('Chi', 'Quỹ CLB'), '=B4-C4'],
    [f('Thu', 'Xé vé'), f('Chi', 'Xé vé'), '=B5-C5'],
    ['=B4+B5', '=C4+C5', '=D4+D5']]).setNumberFormat('#,##0');
  s.getRange('B3:D6').setHorizontalAlignment('right');
  s.getRange('A4:D6').setFontColor(CHU);
  s.getRange('A6:D6').setFontWeight('bold').setBorder(true, null, true, null, null, null, NAVY, SpreadsheetApp.BorderStyle.DOUBLE);
  s.getRange('A8').setValue('Tổng thu gồm cả số dư đầu kỳ. Trang này tự tính từ bảng GiaoDich, không cần sửa.').setFontColor('#50627a');
  s.getRange('A1:D8').setFontFamily(PHONG);
  s.setColumnWidth(1, 200);
  [2, 3, 4].forEach(function (c) { s.setColumnWidth(c, 150); });
  s.setHiddenGridlines(true);
}

/** Số liệu mở sổ theo tin nhắn trong nhóm. Chỉ nạp ở lần cài đặt đầu tiên. */
function duLieuDau_() {
  var gc = 'Theo tin nhắn ghim của Trương Yến, cần đối chiếu';
  return {
    members: [
      { id: 'hoang-mai', name: 'Hoàng Mai', active: true, note: '' },
      { id: 'mai-hoang', name: 'Mai Hoàng', active: true, note: '' },
      { id: 'truong-yen', name: 'Trương Yến', active: true, note: '' }],
    periods: [
      { id: '2027-q1', name: 'Quý I/2027', from: '2027-01', months: 3, due: '2027-01-10', fee: 3000000, court: 0, people: 0, use: 0, note: 'Mức và hạn dự kiến theo thông báo 20/6/2026' }],
    joins: [],
    tx: [
      { id: 'open-clb', date: '2026-12-27', type: 'in', cat: 'Số dư đầu kỳ', fund: 'clb', amount: 7380000, note: gc, at: 1798343000000 },
      { id: 'open-xeve', date: '2026-12-27', type: 'in', cat: 'Số dư đầu kỳ', fund: 'xeve', amount: 500000, note: gc, at: 1798343000001 }]
  };
}
