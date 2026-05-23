import QRCode from "qrcode";
import fs from "fs";

// Update the BASE_URL with your actual Netlify URL after deployment
const BASE_URL = "https://aroma-restaurant-prototype.netlify.app/?table=";
const TABLES = Array.from({ length: 20 }, (_, i) => i + 1);

if (!fs.existsSync("./qr-codes")) {
  fs.mkdirSync("./qr-codes");
}

TABLES.forEach(table => {
  QRCode.toFile(`./qr-codes/table-${table}.png`, BASE_URL + table, { 
    width: 600,
    margin: 2,
    color: {
      dark: '#1C1C1E',  // Dark color for the QR code
      light: '#FFFFFF'  // Background color
    }
  }, (err) => {
    if (err) throw err;
    console.log(`Generated QR for Table ${table}`);
  });
});

console.log("All QR codes generated in the /qr-codes folder!");
