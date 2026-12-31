// Rush Up Perfume: saves each website order as one row in a Google Sheet.
// Paste into a new project at script.google.com (or Extensions > Apps Script inside a Sheet),
// run setup once (it makes the "Rush Up Orders" sheet if there is none), then Deploy > New deployment > Web app,
// Execute as: Me, Who has access: Anyone. Put the web app URL in build/notify.json as "sheet".

const SHEET_NAME = "Orders";
const HEADERS = ["ເວລາ", "ລະຫັດອໍເດີ", "ລາຍການ", "ລວມ (ກີບ)", "ຊື່", "ເບີໂທ", "ທີ່ຢູ່", "ສະຖານະ"];
const STATUSES = ["ລໍສະລິບ", "ຈ່າຍແລ້ວ", "ສົ່ງແລ້ວ", "ຍົກເລີກ"];

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const d = JSON.parse(e.postData.contents);
    const sh = sheet_();
    const code = clean_(d.code, 20);
    if (!/^RU-[0-9A-Z]{3,8}$/.test(code)) return out_("bad");
    const last = sh.getLastRow();
    if (last > 1 && sh.getRange(2, 2, last - 1, 1).getValues().some(r => r[0] === code)) return out_("dup");
    sh.appendRow([
      Utilities.formatDate(new Date(), "Asia/Vientiane", "yyyy-MM-dd HH:mm"),
      code, clean_(d.items, 3000), Math.max(0, Math.round(Number(d.total) || 0)),
      clean_(d.name, 100), clean_(d.phone, 40), clean_(d.address, 500), STATUSES[0],
    ]);
    const row = sh.getLastRow();
    sh.getRange(row, 8).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(STATUSES, true).build());
    sh.getRange(row, 4).setNumberFormat("#,##0");
    return out_("ok");
  } catch (err) {
    return out_("error");
  } finally {
    lock.releaseLock();
  }
}

function book_() {
  const bound = SpreadsheetApp.getActiveSpreadsheet();
  if (bound) return bound;
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty("SHEET_ID");
  if (id) return SpreadsheetApp.openById(id);
  const ss = SpreadsheetApp.create("Rush Up Orders");
  props.setProperty("SHEET_ID", ss.getId());
  return ss;
}

function sheet_() {
  const ss = book_();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.appendRow(HEADERS);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, HEADERS.length).setFontWeight("bold");
    sh.setColumnWidth(3, 320);
  }
  return sh;
}

// Text typed by customers: cut to length, and never let it start a formula.
function clean_(v, max) {
  const s = String(v == null ? "" : v).slice(0, max);
  return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
}

function out_(s) {
  return ContentService.createTextOutput(s);
}

// Run once from the editor (select setup, press Run) to create the Orders tab and grant access.
// The log shows the link of the sheet the orders go to.
function setup() {
  sheet_();
  Logger.log("Orders sheet: " + book_().getUrl());
}
