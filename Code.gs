
function doPost(e) {
  const sheet = SpreadsheetApp
    .getActiveSpreadsheet()
    .getSheetByName("Records");

  if (!sheet) {
    throw new Error("أنشئ ورقة باسم Records أولاً");
  }

  const p = e.parameter;

  sheet.appendRow([
    new Date(),
    p.ip || "",
    p.city || "",
    p.region || "",
    p.country || ""
  ]);

  return ContentService
    .createTextOutput("OK");
}
