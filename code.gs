/**
 * API for Shade Match Dashboard (Standalone version)
 * This script should be deployed as a Web App with access set to "Anyone".
 */

function doGet(e) {
  const action = e.parameter.action;
  
  if (action === 'update') {
    const rowIndex = e.parameter.rowIndex;
    const status = e.parameter.status;
    const sheetName = e.parameter.sheet;
    return handleResponse(markShadeMatch(rowIndex, status, sheetName));
  }
  
  return handleResponse(fetchLots());
}

function handleResponse(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Fetches lots that are "Done" in Received from Dyeing and pending Shade Match.
 */
function fetchLots() {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheets = ss.getSheets();
    const allResults = [];

    // Search all sheets
    for (let s = 0; s < sheets.length; s++) {
      const sheet = sheets[s];
      const sheetName = sheet.getName();
      const data = sheet.getDataRange().getValues();
      let headerRow, headerIndex = -1;

      // Find header row in this sheet
      for (let i = 0; i < Math.min(data.length, 15); i++) {
        if (data[i].includes("Lot No.")) {
          headerRow = data[i];
          headerIndex = i;
          break;
        }
      }

      if (headerIndex === -1) continue; // Skip sheets without "Lot No."

      const colMap = {
        lotNo: headerRow.indexOf("Lot No."),
        item: headerRow.indexOf("Item"),
        color: headerRow.indexOf("Color"),
        party: headerRow.indexOf("Party Name"),
        dyeingHouse: headerRow.indexOf("Dyeing house"),
        roll: headerRow.indexOf("Roll"),
        weight: headerRow.indexOf("Weight"),
        receivedStatus: 20, // Column U
        shadeStatus: 24     // Column Y
      };

      const rows = data.slice(headerIndex + 1);
      rows.forEach((row, index) => {
        const receivedStatus = row[colMap.receivedStatus];
        const shadeStatus = row[colMap.shadeStatus];
        
        const recStatus = String(receivedStatus || "").toLowerCase().trim();
        const sMatch = String(shadeStatus || "").toLowerCase().trim();
        
        if (recStatus === "done" && sMatch !== "pass" && sMatch !== "fail") {
          allResults.push({
            sheetName: sheetName,
            rowIndex: headerIndex + index + 2,
            lotNo: row[colMap.lotNo] || "",
            item: row[colMap.item] || "",
            color: row[colMap.color] || "",
            party: row[colMap.party] || "",
            dyeingHouse: row[colMap.dyeingHouse] || "",
            roll: row[colMap.roll] || "",
            weight: row[colMap.weight] || "",
            shadeStatus: shadeStatus
          });
        }
      });
    }
    
    return { success: true, data: allResults };
  } catch (e) {
    return { success: false, error: e.toString() };
  }
}

/**
 * Updates the shade match status in the specific sheet tab.
 */
function markShadeMatch(rowIndex, status, sheetName) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(sheetName);
    if (!sheet) throw new Error("Could not find sheet: " + sheetName);
    
    // Column Y is 25th column (1-indexed)
    sheet.getRange(rowIndex, 25).setValue(status.toLowerCase());
    return { success: true };
  } catch (e) {
    return { success: false, error: e.toString() };
  }
}
