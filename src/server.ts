import net from "net";
import "dotenv/config";

const Parser = require("teltonika-parser-extended");
const binutils = require("binutils64");

const TCP_PORT = process.env.PORT ? parseInt(process.env.PORT) : 5000;

const server = net.createServer((socket: any) => {
  console.log("Device connected:", socket.remoteAddress);

  let deviceImei: string | null = null;

  socket.on("data", async (data: Buffer) => {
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
        console.log(`Data received from device ${deviceImei}`);

        const data = avl;
        data.imei = deviceImei;

        const res = await fetch(process.env.API_URL!, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Basic ${Buffer.from(
              `${process.env.API_USERNAME}:${process.env.API_PASSWORD}`,
            ).toString("base64")}`,
          },
          body: JSON.stringify(data),
        });

        if (!res.ok) {
          const result = await res.json();
          console.error("Error sending data to API: \n", result);
        } else {
          console.log("Data sent to API successfully");
        }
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
