import { spawn } from "node:child_process";
import { createSocket } from "node:dgram";
import { createRequire } from "node:module";
import { createInterface } from "node:readline";
import { stripVTControlCharacters } from "node:util";

function getLanAddress() {
  return new Promise((resolve) => {
    const socket = createSocket("udp4");
    socket.once("error", () => {
      socket.close();
      resolve(undefined);
    });

    // 让系统选择默认 IPv4 路由，UDP connect 本身不会发出数据包。
    socket.connect(9, "192.0.2.1", () => {
      const { address } = socket.address();
      socket.close();
      resolve(address);
    });
  });
}

const args = process.argv.slice(2);
const hasExplicitHost = args.some((arg) => /^(?:-H|--hostname)(?:=|$)/.test(arg));
const lanAddress = hasExplicitHost ? undefined : await getLanAddress();
const next = createRequire(import.meta.url).resolve("next/dist/bin/next");
const child = spawn(process.execPath, [next, "dev", "--webpack", ...args], {
  stdio: ["inherit", "pipe", "inherit"],
});

const output = createInterface({ input: child.stdout, crlfDelay: Infinity });
output.on("line", (line) => {
  const networkUrl = /^\s*- Network:\s+(https?:\/\/\S+)/.exec(stripVTControlCharacters(line))?.[1];
  if (!networkUrl || hasExplicitHost) {
    console.log(line);
    return;
  }
  if (lanAddress) {
    const url = new URL(networkUrl);
    url.hostname = lanAddress;
    console.log(`  - 手机局域网:   ${url.href}`);
  }
});

child.once("error", (error) => {
  console.error(`无法启动 Next.js 开发服务 ${error.message}`);
  process.exitCode = 1;
});
child.once("exit", (code, signal) => {
  process.exitCode = code ?? (signal === "SIGINT" ? 130 : 1);
});
