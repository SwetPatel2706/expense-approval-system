import { once } from "node:events";
import { createServer, type AddressInfo, type Socket } from "node:net";

export interface ReceivedEmail {
  to: string;
  subject: string;
  /** The token from the link in the email, if any */
  token?: string;
}

/** A minimal SMTP server that keeps the emails it receives. */
export async function startMailServer() {
  const inbox: ReceivedEmail[] = [];
  let failing = false;

  const server = createServer((socket: Socket) => {
    let buffer = "";
    let inData = false;
    socket.setEncoding("utf8");
    socket.on("error", () => {});
    socket.write("220 test\r\n");
    socket.on("data", (chunk) => {
      buffer += chunk;
      for (;;) {
        const terminator = inData ? "\r\n.\r\n" : "\r\n";
        const end = buffer.indexOf(terminator);
        if (end < 0) return;
        const text = buffer.slice(0, end);
        buffer = buffer.slice(end + terminator.length);

        if (inData) {
          inData = false;
          inbox.push(parse(text));
          socket.write("250 ok\r\n");
        } else if (/^DATA/i.test(text)) {
          inData = true;
          socket.write("354 go\r\n");
        } else if (/^RCPT/i.test(text) && failing) {
          socket.write("550 no\r\n");
        } else {
          socket.write(/^QUIT/i.test(text) ? "221 bye\r\n" : "250 ok\r\n");
        }
      }
    });
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");

  return {
    url: `smtp://127.0.0.1:${(server.address() as AddressInfo).port}`,
    inbox,
    setFailing: (value: boolean) => (failing = value),
    close: () => server.close(),
    /** Waits for the next email to an address and removes it from the inbox. */
    async receive(to: string): Promise<ReceivedEmail> {
      for (let i = 0; i < 100; i++) {
        const index = inbox.findIndex((email) => email.to === to);
        if (index >= 0) return inbox.splice(index, 1)[0]!;
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
      throw new Error(`No email arrived for ${to}`);
    },
  };
}

function parse(message: string): ReceivedEmail {
  const body = message.replace(/=\r\n/g, "").replace(/=3D/g, "=");
  return {
    to: /^To: (.*)$/m.exec(message)![1]!.trim(),
    subject: /^Subject: (.*)$/m.exec(message)![1]!.trim(),
    token: /#([\w-]+)/.exec(body)?.[1],
  };
}
