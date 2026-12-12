import 'server-only';
export async function boundedFormData(request: Request, limit: number): Promise<FormData> {
  if (Number(request.headers.get('content-length')) > limit) throw Error('size');
  const reader = request.body?.getReader();
  if (!reader) throw Error('invalid');
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const result = await reader.read();
    if (result.done) break;
    size += result.value.byteLength;
    if (size > limit) {
      await reader.cancel();
      throw Error('size');
    }
    chunks.push(result.value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return new Response(bytes, {
    headers: { 'Content-Type': request.headers.get('content-type') ?? '' },
  }).formData();
}
