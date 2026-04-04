import net from "net";
import "dotenv/config";
import fs from "fs";
import path from "path";

const Parser = require("teltonika-parser-extended");
const binutils = require("binutils64");

const TCP_PORT = process.env.PORT ? parseInt(process.env.PORT) : 5000;

const server = net.createServer((socket: any) => {
  console.log("Device connected:", socket.remoteAddress);

  let deviceImei: string | null = null;

  socket.on("data", (data: Buffer) => {
    try {
      const parser = new Parser(data);
      const datetime = new Date().toISOString().replace("T", " ").slice(0, 19);

      if (parser.isImei) {
        deviceImei = parser.imei;
        console.log();
        console.log(datetime);
        console.log("IMEI received:", deviceImei);

        // send ACK to device
        socket.write(Buffer.alloc(1, 1));
      } else {
        const avl = parser.getAvl();

        // send record count back to device
        const writer = new binutils.BinaryWriter();
        writer.WriteInt32(avl.number_of_data);
        socket.write(writer.ByteBuffer);

        console.log();
        console.log(datetime);
        console.log(
          `Data from device ${deviceImei}:`,
          JSON.stringify(avl, null, 2),
        );

        // const data = {
        //   imei: deviceImei || "-",
        //   lat: avl.gps?.latitude || "-",
        //   long: avl.gps?.longitude || "-",
        //   angle: avl.gps?.angle || "-",
        //   speed: avl.gps?.speed || "-",
        //   ignition:
        //     avl.ioElements?.find((e: any) => e.id === 239)?.value || "-",
        //   movement:
        //     avl.ioElements?.find((e: any) => e.id === 240)?.value || "-",
        //   milage: avl.ioElements?.find((e: any) => e.id === 16)?.value || "-",
        //   ext_voltage:
        //     avl.ioElements?.find((e: any) => e.id === 66)?.value || "-",
        //   battery_voltage:
        //     avl.ioElements?.find((e: any) => e.id === 67)?.value || "-",
        // };

        // save to json
        const formattedDatetime = new Date()
          .toISOString()
          .replace(/[:.]/g, "")
          .replace("T", "_")
          .split("Z")[0];

        const folderPath = path.join(process.cwd(), "results");
        if (!fs.existsSync(folderPath)) {
          fs.mkdirSync(folderPath);
        }

        const fileName = `${formattedDatetime}_${deviceImei}.json`;
        const filePath = path.join(folderPath, fileName);
        fs.writeFileSync(filePath, JSON.stringify(avl, null, 2), "utf8");
      }
    } catch (err) {
      console.error("Error parsing data:", err);
    }
  });

  socket.on("end", () =>
    console.log(`Device ${deviceImei || socket.remoteAddress} disconnected`),
  );
  socket.on("error", (err: any) => console.error("Socket error:", err));
});

server.listen(TCP_PORT, () =>
  console.log(`TCP Server running on port ${TCP_PORT}`),
);
