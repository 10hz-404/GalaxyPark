import { spawn } from "node:child_process";
import { createSocket } from "node:dgram";
import { createRequire } from "node:module";
import { createInterface } from "node:readline";
import { stripVTControlCharacters } from "node:util";

/** 查询系统默认 IPv4 路由使用的本机地址。 */
function getLanAddress() {
  return new Promise(/** 将 UDP 路由选择包装为一次性的异步结果。 */ (resolve) => {
    const socket = createSocket("udp4");
    socket.once("error", /** 网络不可用时关闭探测套接字并返回空地址。 */ () => {
      socket.close();
      resolve(undefined);
    });

    // 让系统选择默认 IPv4 路由，UDP connect 本身不会发出数据包。
    socket.connect(9, "192.0.2.1", /** 保存路由实际使用的地址并释放套接字。 */ () => {
      const { address } = socket.address();
      socket.close();
      resolve(address);
    });
  });
}

const args = process.argv.slice(2);
const hasExplicitHost = args.some(/** 检查用户是否主动覆盖了开发服务的监听主机。 */ (arg) => /^(?:-H|--hostname)(?:=|$)/.test(arg));
const lanAddress = hasExplicitHost ? undefined : await getLanAddress();
const next = createRequire(import.meta.url).resolve("next/dist/bin/next");
const child = spawn(process.execPath, [next, "dev", "--webpack", ...args], {
  stdio: ["inherit", "pipe", "inherit"],
});

const output = createInterface({ input: child.stdout, crlfDelay: Infinity });
output.on("line", /** 转发 Next.js 日志并用实际局域网地址替换网络提示。 */ (line) => {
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

child.once("error", /** 将子进程启动失败传达给调用方。 */ (error) => {
  console.error(`无法启动 Next.js 开发服务 ${error.message}`);
  process.exitCode = 1;
});
child.once("exit", /** 转发 Next.js 的退出状态并保留中断退出码。 */ (code, signal) => {
  process.exitCode = code ?? (signal === "SIGINT" ? 130 : 1);
});
