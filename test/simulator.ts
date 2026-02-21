import net from "net";
const Parser = require("teltonika-parser-extended");
const binutils = require("binutils64");

// === Konfigurasi TCP ===
const HOST = "0.tcp.ap.ngrok.io"; // ganti sesuai ngrok
const PORT = 16789; // ganti sesuai ngrok

const client = net.createConnection(PORT, HOST, () => {
  console.log("Connected to TCP server");

  // Kirim IMEI sesuai spec Teltonika
  const imei = "356789012345678";
  const imeiBuffer = Buffer.alloc(imei.length + 2);
  imeiBuffer.writeUInt16BE(imei.length, 0); // 2 byte length prefix
  imeiBuffer.write(imei, 2); // IMEI string
  client.write(imeiBuffer);
  console.log("Sent IMEI:", imei);
});

// Fungsi untuk generate buffer AVL format Codec 8E
function generateAvlBuffer() {
  const writer = new binutils.BinaryWriter();

  const codec_id = 142; // Codec 8E
  const number_of_data = 1; // 1 record

  // --- Header ---
  // data_length = total byte dari codec_id sampai akhir AVL record (tanpa header 4 byte data_length)
  // Kita hitung perkiraan byte: timestamp(8) + priority(1) + lon(4) + lat(4) + alt(2) + angle(2) + sat(1) + speed(2) + event_id(2) + ioCountInt8(2+2*2) + number_of_data2(1) + CRC(4)
  const data_length =
    8 + 1 + 4 + 4 + 2 + 2 + 1 + 2 + 2 + 2 + (2 + 2 + 1 + 2 + 1 + 1) + 0;
  writer.WriteInt32(data_length); // total byte data
  writer.WriteUInt8(codec_id); // codec_id
  writer.WriteUInt8(number_of_data); // number_of_data

  // --- AVL Record ---
  const timestamp = Math.floor(Date.now() / 1000); // gunakan number, bukan BigInt
  writer.WriteInt64(timestamp); // 8 byte timestamp
  writer.WriteUInt8(1); // priority
  writer.WriteInt32(Math.floor(106.8166 * 10000000)); // longitude
  writer.WriteInt32(Math.floor(-6.2 * 10000000)); // latitude
  writer.WriteInt16(10); // altitude
  writer.WriteInt16(90); // angle/course
  writer.WriteUInt8(5); // satellites
  writer.WriteInt16(50); // speed
  writer.WriteUInt16(1); // event_id
  writer.WriteUInt16(2); // properties_count

  // --- IO Elements int8 (values <=255) ---
  writer.WriteUInt16(2); // ioCount int8
  writer.WriteUInt16(1); // property_id 1
  writer.WriteUInt8(123); // value
  writer.WriteUInt16(2); // property_id 2
  writer.WriteUInt8(200); // value

  // --- IO Elements int16, int32, int64 (kosong kalau tidak ada) ---
  writer.WriteUInt16(0); // ioCount int16
  writer.WriteUInt16(0); // ioCount int32
  writer.WriteUInt16(0); // ioCount int64

  // --- Footer ---
  writer.WriteUInt8(number_of_data); // number_of_data2
  writer.WriteUInt8(0); // CRC 0
  writer.WriteUInt8(0); // CRC 1
  writer.WriteUInt8(0); // CRC 2
  writer.WriteUInt8(0); // CRC 3

  return writer.ByteBuffer;
}

// Kirim AVL setiap 5 detik
setInterval(() => {
  try {
    const buffer = generateAvlBuffer();
    client.write(buffer);
    console.log("Sent simulated AVL data");

    // Optional: parse untuk cek output
    const parsed = new Parser(buffer);
    console.log("Parsed AVL:", parsed.getAvl());
  } catch (err) {
    console.error(err);
  }
}, 5000);
