"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const net_1 = __importDefault(require("net"));
require("dotenv/config");
const Parser = require("teltonika-parser-extended");
const binutils = require("binutils64");
const TCP_PORT = process.env.PORT ? parseInt(process.env.PORT) : 5000;
const server = net_1.default.createServer((socket) => {
    console.log("Device connected:", socket.remoteAddress);
    let deviceImei = null;
    socket.on("data", (data) => {
        try {
            const parser = new Parser(data);
            if (parser.isImei) {
                deviceImei = parser.imei;
                console.log("IMEI received:", deviceImei);
                // send ACK to device
                socket.write(Buffer.alloc(1, 1));
            }
            else {
                const avl = parser.getAvl();
                // send record count back to device
                const writer = new binutils.BinaryWriter();
                writer.WriteInt32(avl.number_of_data);
                socket.write(writer.ByteBuffer);
                console.log(`Data from device ${deviceImei}:`, JSON.stringify(avl, null, 2));
            }
        }
        catch (err) {
            console.error("Error parsing data:", err);
        }
    });
    socket.on("end", () => console.log(`Device ${deviceImei || socket.remoteAddress} disconnected`));
    socket.on("error", (err) => console.error("Socket error:", err));
});
server.listen(TCP_PORT, () => console.log(`TCP Server running on port ${TCP_PORT}`));
