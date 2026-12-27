export function base64ToArrayBuffer(b64: string): ArrayBuffer {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

export function resolveGlbSource(
  source: string,
  onBuffer: (buf: ArrayBuffer) => void,
  onError: (err: unknown) => void,
): void {
  if (source.startsWith("url:")) {
    const url = source.slice(4);
    fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
        return res.arrayBuffer();
      })
      .then(onBuffer, onError);
    return;
  }
  try {
    onBuffer(base64ToArrayBuffer(source));
  } catch (err) {
    onError(err);
  }
}
