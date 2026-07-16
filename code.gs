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

      // Find header row in this sheet (case-insensitive search for "lot no")
      for (let i = 0; i < Math.min(data.length, 15); i++) {
        const hasLotNo = data[i].some(cell => {
          const val = String(cell).toLowerCase().trim();
          return val === "lot no" || val === "lot no.";
        });
        if (hasLotNo) {
          headerRow = data[i];
          headerIndex = i;
          break;
        }
      }

      if (headerIndex === -1) continue; // Skip sheets without "lot no"

      // Helper to find header index case-insensitively
      const findHeaderIndex = (keywords, fallback) => {
        const idx = headerRow.findIndex(cell => {
          const val = String(cell).toLowerCase().trim();
          return keywords.some(kw => val === kw || val.includes(kw));
        });
        return idx !== -1 ? idx : fallback;
      };

      // Identify status columns (there are multiple columns named "Status")
      const statusCols = [];
      headerRow.forEach((cell, idx) => {
        if (String(cell).toLowerCase().trim() === "status") {
          statusCols.push(idx);
        }
      });

      const receivedStatusCol = statusCols.length >= 1 ? statusCols[0] : 20; // First Status column (Dyeing)
      const shadeStatusCol = statusCols.length >= 2 ? statusCols[1] : 24;    // Second Status column (Shade Match)

      const colMap = {
        lotNo: findHeaderIndex(["lot no", "lot no.", "lotno"], 1),
        item: findHeaderIndex(["item"], 3),
        color: findHeaderIndex(["color"], 4),
        party: findHeaderIndex(["party name", "party"], 6),
        dyeingHouse: findHeaderIndex(["dyeing house", "dyeing"], 8),
        roll: findHeaderIndex(["roll"], 2),
        weight: findHeaderIndex(["weight"], 5),
        receivedStatus: receivedStatusCol,
        shadeStatus: shadeStatusCol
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
    
    // Find header row to dynamically locate the Shade Match column
    const data = sheet.getDataRange().getValues();
    let headerRow, headerIndex = -1;
    for (let i = 0; i < Math.min(data.length, 15); i++) {
      const hasLotNo = data[i].some(cell => {
        const val = String(cell).toLowerCase().trim();
        return val === "lot no" || val === "lot no.";
      });
      if (hasLotNo) {
        headerRow = data[i];
        headerIndex = i;
        break;
      }
    }
    
    let shadeColumnIndex = 25; // Fallback to column Y (25th column, 1-indexed)
    if (headerIndex !== -1) {
      const statusCols = [];
      headerRow.forEach((cell, idx) => {
        if (String(cell).toLowerCase().trim() === "status") {
          statusCols.push(idx);
        }
      });
      if (statusCols.length >= 2) {
        shadeColumnIndex = statusCols[1] + 1; // Convert to 1-indexed
      }
    }
    
    sheet.getRange(rowIndex, shadeColumnIndex).setValue(status.toLowerCase());
    return { success: true };
  } catch (e) {
    return { success: false, error: e.toString() };
  }
}
