function main() {
  const iframe = document.querySelector("iframe");
  // read the file param
  const urlObj = new URL(window.location.href);
  const iframeUrl = new URL(iframe.dataset.src);
  const viewerOrigin = iframeUrl.origin;
  const viewerReady = listenToViewer(iframe, viewerOrigin);
  const entry = urlObj.searchParams.get("pdf_entry");
  let filePath = urlObj.searchParams.get("file");
  if (entry === "pdf_popup" || entry === "pdf_right_menu") {
    urlObj.searchParams.delete("pdf_entry");
    try {
      window.history.replaceState(window.history.state, "", urlObj.href);
      if (filePath) iframeUrl.searchParams.set("pdf_entry", entry);
    } catch {
      // 无法清理入口时仍正常打开文件，不重复透传。
    }
  }
  if (!filePath) {
    restorePdf();
    hiddenLoading();
    return;
  }

  iframe.src = iframeUrl.href;
  let fileIndex = filePath.indexOf("file:///");
  if (fileIndex < 0) fileIndex = filePath.indexOf("http://");
  if (fileIndex < 0) fileIndex = filePath.indexOf("https://");

  if (fileIndex > 0) {
    filePath = filePath.slice(fileIndex);
  }

  fetch(filePath).then((response) => {
    return response.blob();
  })
    .then((blob) => {
      viewerReady.then(function () {
        iframe.contentWindow.postMessage({
          type: "pdf-local-file",
          blob: blob,
          fileName: getDecodedFileName(filePath),
        }, viewerOrigin);
      });
    }).catch(function (err) {
      console.error(err);
      restorePdf(filePath);
      hiddenLoading();
    });

  function restorePdf(filepath) {
    iframeUrl.searchParams.delete("file");
    if (filepath) iframeUrl.searchParams.set("file", filepath);
    iframe.src = iframeUrl.href;
  }

  function getDecodedFileName(url) {
    const encodedFileName = url.split("/").pop();
    const decodedFileName = decodeURIComponent(encodedFileName);
    return decodedFileName;
  }
}

// 在加载 iframe 前开始监听，兼容阅读器先就绪和文件先下载完成两种顺序。
function listenToViewer(iframe, viewerOrigin) {
  return new Promise((resolve) => {
    globalThis.addEventListener("message", (event) => {
      if (
        event.origin !== viewerOrigin || event.source !== iframe.contentWindow
      ) {
        return;
      }
      const data = event.data;
      if (!data) return;
      if (data.type === "pdf-ready") {
        resolve();
      } else if (data.type === "pdf-loaded") {
        hiddenLoading();
      } else if (data.type === "update-title") {
        document.title = data.title;
      }
    });
  });
}

function hiddenLoading() {
  const ele = document.getElementById("loading");
  if (!ele) return;
  ele.style.display = "none";
}

main();
