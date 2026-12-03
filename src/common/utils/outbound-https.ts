import dns from 'node:dns';
import dnsPromises from 'node:dns/promises';
import https from 'node:https';

export type HttpsJsonResult<T> = {
  status: number;
  data: T;
};

type HttpsTarget =
  | { mode: 'ip'; host: string }
  | { mode: 'hostname'; host: string };

async function resolveIpv4Addresses(hostname: string): Promise<string[]> {
  try {
    const ips = await dnsPromises.resolve4(hostname);

    if (ips.length > 0) {
      return ips;
    }
  } catch {
    // fall through to lookup
  }

  const lookedUp = await dnsPromises.lookup(hostname, { family: 4 });

  return [lookedUp.address];
}

function ipv4Lookup(
  hostname: string,
  _options: dns.LookupOptions,
  callback: (err: NodeJS.ErrnoException | null, address: string, family: number) => void,
) {
  dns.lookup(hostname, { family: 4 }, callback);
}

function requestOnce<T>(
  url: URL,
  target: HttpsTarget,
  method: 'GET' | 'POST',
  headers: Record<string, string>,
  body: string | null,
  timeoutMs: number,
): Promise<HttpsJsonResult<T>> {
  return new Promise((resolve, reject) => {
    const requestHeaders: Record<string, string> = {
      ...headers,
      Host: url.hostname,
    };

    if (body !== null) {
      requestHeaders['Content-Length'] = String(Buffer.byteLength(body));
    }

    const req = https.request(
      {
        ...(target.mode === 'hostname'
          ? { hostname: target.host, lookup: ipv4Lookup }
          : { host: target.host }),
        port: url.port ? Number(url.port) : 443,
        path: `${url.pathname}${url.search}`,
        method,
        headers: requestHeaders,
        servername: url.hostname,
        timeout: timeoutMs,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');

          if (!text.trim()) {
            resolve({
              status: res.statusCode ?? 500,
              data: {} as T,
            });
            return;
          }

          try {
            resolve({
              status: res.statusCode ?? 500,
              data: JSON.parse(text) as T,
            });
          } catch {
            reject(
              new Error(
                `Non-JSON HTTP ${res.statusCode}: ${text.slice(0, 240)}`,
              ),
            );
          }
        });
      },
    );

    req.on('timeout', () => {
      req.destroy(new Error(`HTTPS timeout after ${timeoutMs}ms`));
    });

    req.on('error', reject);

    if (body !== null) {
      req.write(body);
    }

    req.end();
  });
}

async function requestJsonHttps<T>(
  urlString: string,
  method: 'GET' | 'POST',
  headers: Record<string, string>,
  body: unknown | null,
  timeoutMs: number,
): Promise<HttpsJsonResult<T>> {
  const url = new URL(urlString);
  const payload = body === null ? null : JSON.stringify(body);
  const ipv4Addresses = await resolveIpv4Addresses(url.hostname);

  const targets: HttpsTarget[] = [
    ...ipv4Addresses.map((host) => ({ mode: 'ip' as const, host })),
    { mode: 'hostname', host: url.hostname },
  ];

  let lastError: unknown;

  for (const target of targets) {
    try {
      return await requestOnce<T>(
        url,
        target,
        method,
        headers,
        payload,
        timeoutMs,
      );
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError ?? new Error('Outbound HTTPS request failed');
}

export function postJsonHttps<T>(
  urlString: string,
  headers: Record<string, string>,
  body: unknown,
  timeoutMs: number,
) {
  return requestJsonHttps<T>(urlString, 'POST', headers, body, timeoutMs);
}

export function getJsonHttps<T>(
  urlString: string,
  headers: Record<string, string>,
  timeoutMs: number,
) {
  return requestJsonHttps<T>(urlString, 'GET', headers, null, timeoutMs);
}