// OneAIFW v0.5 使用的 0.3.1 资源。镜像之间复用同一份 SHA3-256 清单。
const mirrors = [
  "https://raw.githubusercontent.com/funstory-ai/OneAIFW-Assets/db9eada31c31927b31403d6d22c5b527a1e620e1/",
  "https://www.modelscope.cn/models/awwaawwa/OneAIFW-Assets/resolve/d0a2622a56388b2cc0b16ddc5a92763533085d04/",
];
const hello = "6798ee0d9caae76f088caffcc9ede742a5d0e2afc237c1b25c789912ec06f2ab";
const hashes = {
  "wasm/ort-wasm-simd.wasm": "0c1482593eb573d11e6e6c5539cf5436a323e4d49b843135317f053ab0523277",
  "models/funstory-ai/neurobert-mini/onnx/model_quantized.onnx": "a7c4bfc5e2b7cfdfce2012b38e6eca712b433c4ed47ffc973ee9e3964056834a",
  "models/funstory-ai/neurobert-mini/config.json": "7c87eb7cf683b4b1c6667be6526a2572ba7ed5470e28d1cc2d790da7fdecfe67",
  "models/funstory-ai/neurobert-mini/special_tokens_map.json": "27e347cc67dd8911ba62747cb27eb859b0e02cf1642d225941ba94aee7301929",
  "models/funstory-ai/neurobert-mini/tokenizer.json": "eed0880f7d29cacf7d8d6ea97c567e090d88b430a99bf6f5d794b5ed9676271a",
  "models/funstory-ai/neurobert-mini/tokenizer_config.json": "c5588221f92a9f9760952478225d6e8b49c0c357e24b97bb59e7176b2e1c9d32",
  "models/funstory-ai/neurobert-mini/vocab.txt": "664a3166babef390a5ea3b74d86845cb44c08e0f96a91f3a5fb9186740dd92e9",
  "models/ckiplab/bert-tiny-chinese-ner/onnx/model_quantized.onnx": "0d723d495d0365236e12e51abbcb97407e8d1f51ec3154656e9267de31fc9ce6",
  "models/ckiplab/bert-tiny-chinese-ner/config.json": "c59fd1756f317135ed604b726693e4ed64200ff2bfc70ea54fa46a2c89caf110",
  "models/ckiplab/bert-tiny-chinese-ner/special_tokens_map.json": "a1c1129d50f6893def2d27864ea26bf57f955218b55a79b1c8bffe57292cb99f",
  "models/ckiplab/bert-tiny-chinese-ner/tokenizer.json": "d352beb099147280fd118b0eda11be3ceb4a9a9dc72db63ed50659212973e46c",
  "models/ckiplab/bert-tiny-chinese-ner/tokenizer_config.json": "18bba7d7a07d5ef7216849fdb208eea9db13fa6fa32e47343950a8bde78a6131",
  "models/ckiplab/bert-tiny-chinese-ner/vocab.txt": "c293de42e6ce58ae59c20d3cb99555e9e253e0eb4c3d7e5f1c3bc6102374a6b1",
};

export async function loadManagedAssets(sha3) {
  let cache, keys = [];
  try {
    cache = await globalThis.caches?.open("oneaifw-assets-v0.3.1");
    if (cache) keys = await cache.keys();
  } catch {
    // 禁用 CacheStorage 时仍可校验后直接在内存中使用。
  }

  async function verify(response, digest) {
    if (!response?.ok) return null;
    const bytes = new Uint8Array(await response.arrayBuffer());
    return sha3(bytes) === digest ? bytes : null;
  }

  async function download(base, path, digest) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), path === "hello.json" ? 10000 : 90000);
    try {
      const response = await fetch(base + path, {
        cache: "no-store",
        credentials: "omit",
        signal: controller.signal,
      });
      const bytes = await verify(response, digest);
      if (!bytes) throw new Error(`OneAIFW 资源不可用或校验失败: ${path}`);
      return bytes;
    } finally {
      clearTimeout(timer);
    }
  }

  // 仅在本地缺少有效资源时探测镜像。远端内容不能决定版本或文件路径。
  let preferred;
  const assets = new Map();
  for (const [path, digest] of Object.entries(hashes)) {
    // 旧版缓存的 URL 仅用作本地索引，绝不用于发起网络请求。
    for (const key of keys) {
      if (!key.url.endsWith("/" + path)) continue;
      try {
        const bytes = await verify(await cache.match(key), digest);
        if (bytes) {
          assets.set(path, bytes);
          break;
        }
      } catch {
        // 缓存不可读时从固定镜像重新获取。
      }
    }
    if (assets.has(path)) continue;
    if (!preferred) {
      preferred = await Promise.any(mirrors.map(async (base) => {
        await download(base, "hello.json", hello);
        return base;
      }));
    }
    for (const base of [preferred, ...mirrors.filter((url) => url !== preferred)]) {
      try {
        const bytes = await download(base, path, digest);
        assets.set(path, bytes);
        preferred = base;
        if (cache) await cache.put(base + path, new Response(bytes)).catch(() => {});
        break;
      } catch (error) {
        console.warn("[aifw-js]", base, path, error);
      }
    }
    if (!assets.has(path)) throw new Error(`OneAIFW 无有效资源: ${path}`);
  }
  return assets;
}
